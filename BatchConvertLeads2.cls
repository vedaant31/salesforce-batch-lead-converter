public class BatchConvertLeads2 implements Database.Batchable<SObject>, Database.Stateful {

    public Integer successCount = 0;
    public Integer failureCount = 0;
    public Integer skippedCount = 0;

    private String convertedStatusLabel;
    private Id defaultOwnerId;
    private Id contactRecordTypeId;
    private Set<String> processedEmailsAcrossBatch = new Set<String>();

    // Dynamic Configurations
    public String contactHandling = 'overwrite_blanks';
    public String accountHandling = 'exact_name';
    public Boolean createOpportunity = false;
    public String notifyEmail = '';

    public BatchConvertLeads2() {
        initializeDefaults();
    }

    // Overloaded Constructor for the REST API
    public BatchConvertLeads2(String cHandling, String aHandling, Boolean createOpp, String email) {
        initializeDefaults();
        if(cHandling != null) this.contactHandling = cHandling;
        if(aHandling != null) this.accountHandling = aHandling;
        this.createOpportunity = (createOpp != null) ? createOpp : false;
        if(email != null) this.notifyEmail = email;
    }

    private void initializeDefaults() {
        LeadStatus status = [
            SELECT MasterLabel FROM LeadStatus WHERE IsConverted = TRUE LIMIT 1
        ];
        convertedStatusLabel = status.MasterLabel;

        try {
            defaultOwnerId = [
                SELECT Id FROM User
                WHERE IsActive = TRUE
                AND Profile.Name = 'System Administrator'
                LIMIT 1
            ].Id;
        } catch (Exception e) {
            defaultOwnerId = UserInfo.getUserId();
        }

        try {
            contactRecordTypeId = [
                SELECT Id FROM RecordType
                WHERE SObjectType = 'Contact' AND DeveloperName = 'Client'
                LIMIT 1
            ].Id;
        } catch (Exception e) {
            System.debug(LoggingLevel.WARN, 'Contact RecordType Client not found.');
        }
    }

    public Database.QueryLocator start(Database.BatchableContext bc) {
        return Database.getQueryLocator([
            SELECT Id, FirstName, LastName, Company, Email, Phone, MobilePhone,
                   Title, LeadSource, Description, OwnerId,
                   Street, City, State, PostalCode, Country,
                   NumberOfEmployees, AnnualRevenue, Industry, Website,
                   Rating, Fax
            FROM Lead
            WHERE IsConverted = FALSE
            AND Email != null
        ]);
    }

    public void execute(Database.BatchableContext bc, List<SObject> scope) {
        List<Lead> leads = (List<Lead>) scope;

        Set<Id> ownerIds = new Set<Id>();
        for (Lead l : leads) {
            if (l.OwnerId != null) ownerIds.add(l.OwnerId);
        }

        Map<Id, Boolean> ownerActiveStatus = new Map<Id, Boolean>();
        for (User u : [SELECT Id, IsActive FROM User WHERE Id IN :ownerIds]) {
            ownerActiveStatus.put(u.Id, u.IsActive);
        }

        List<Lead> leadsToFix = new List<Lead>();
        for (Lead l : leads) {
            Boolean isActive = ownerActiveStatus.get(l.OwnerId);
            if (isActive != null && !isActive) {
                l.OwnerId = defaultOwnerId;
                leadsToFix.add(l);
            }
        }
        if (!leadsToFix.isEmpty()) {
            Database.update(leadsToFix, false);
        }

        Set<String> emails = new Set<String>();
        for (Lead l : leads) {
            if (String.isNotBlank(l.Email)) {
                emails.add(normalizeEmail(l.Email));
            }
        }

        Map<String, Contact> emailToContact = new Map<String, Contact>();
        if (contactHandling != 'create_duplicate') {
            for (Contact c : [
                SELECT Id, Email, AccountId, Phone, MobilePhone, MailingStreet, MailingCity,
                       MailingState, MailingPostalCode, MailingCountry, Title, Description,
                       LeadSource, Fax
                FROM Contact
                WHERE Email IN :emails
            ]) {
                emailToContact.put(normalizeEmail(c.Email), c);
            }
        }

        Set<String> emailsHandledInScope = new Set<String>();
        Set<String> companiesLower = new Set<String>();
        Map<String, String> lowerToOriginalCompany = new Map<String, String>();
        Set<String> companiesOriginal = new Set<String>();

        for (Lead l : leads) {
            String email = normalizeEmail(l.Email);
            Boolean alreadyProcessed = processedEmailsAcrossBatch.contains(email);
            Boolean alreadyHandledInScope = emailsHandledInScope.contains(email);
            Boolean hasExistingContact = emailToContact.containsKey(email);
            Boolean existingContactHasAccount = hasExistingContact && emailToContact.get(email).AccountId != null;

            if (!alreadyProcessed && !alreadyHandledInScope && !existingContactHasAccount && String.isNotBlank(l.Company) && accountHandling != 'create_new') {
                String lower = l.Company.trim().toLowerCase();
                String original = l.Company.trim();
                companiesOriginal.add(original);
                companiesLower.add(lower);
                lowerToOriginalCompany.put(lower, original);
            }
        }

        Map<String, Id> companyToAccount = new Map<String, Id>();
        if (accountHandling != 'create_new') {
            for (Account acc : [SELECT Id, Name FROM Account WHERE Name IN :companiesOriginal]) {
                companyToAccount.put(acc.Name.toLowerCase().trim(), acc.Id);
            }
        }

        List<Account> accountsToInsert = new List<Account>();
        for (Lead l : leads) {
            if(accountHandling == 'create_new' && String.isNotBlank(l.Company)) {
                accountsToInsert.add(new Account(Name = l.Company.trim()));
            } else if (String.isNotBlank(l.Company)) {
                String lowerComp = l.Company.trim().toLowerCase();
                if (!companyToAccount.containsKey(lowerComp) && !lowerToOriginalCompany.isEmpty()) {
                    accountsToInsert.add(new Account(Name = lowerToOriginalCompany.get(lowerComp)));
                    lowerToOriginalCompany.remove(lowerComp); // prevents duplicates in insertion list
                }
            }
        }

        if (!accountsToInsert.isEmpty()) {
            Database.SaveResult[] accResults = Database.insert(accountsToInsert, false);
            for (Integer i = 0; i < accResults.size(); i++) {
                if (accResults[i].isSuccess() && accountHandling != 'create_new') {
                    String insertedNameLower = accountsToInsert[i].Name.toLowerCase().trim();
                    companyToAccount.put(insertedNameLower, accResults[i].getId());
                }
            }
        }

        List<Contact> contactsToUpdate = new List<Contact>();
        List<Database.LeadConvert> conversions  = new List<Database.LeadConvert>();
        List<Id> leadIdsBeingConverted           = new List<Id>();
        List<String> conversionEmails            = new List<String>();

        for (Lead l : leads) {
            String email = normalizeEmail(l.Email);

            if (processedEmailsAcrossBatch.contains(email) || emailsHandledInScope.contains(email)) {
                skippedCount++;
                continue;
            }

            if (emailToContact.containsKey(email)) {
                if (contactHandling == 'skip') {
                    skippedCount++;
                    continue; // Do not convert
                }
                
                Contact existingContact = emailToContact.get(email);
                
                if (contactHandling != 'create_duplicate') {
                    Contact contactUpdate = buildContactUpdateFromLead(l, existingContact, contactHandling);
                    if (contactUpdate != null) {
                        contactsToUpdate.add(contactUpdate);
                    }
                }

                Database.LeadConvert lc = new Database.LeadConvert();
                lc.setLeadId(l.Id);
                lc.setConvertedStatus(convertedStatusLabel);
                lc.setDoNotCreateOpportunity(!this.createOpportunity);
                lc.setOwnerId(l.OwnerId != null ? l.OwnerId : defaultOwnerId);
                
                if (contactHandling != 'create_duplicate') {
                    lc.setContactId(existingContact.Id);
                }

                Id accountIdForConversion = null;
                if (existingContact.AccountId != null && contactHandling != 'create_duplicate') {
                    accountIdForConversion = existingContact.AccountId;
                } else if (String.isNotBlank(l.Company)) {
                    String comp = l.Company.trim().toLowerCase();
                    if (companyToAccount.containsKey(comp)) {
                        accountIdForConversion = companyToAccount.get(comp);
                    }
                }

                if (accountIdForConversion != null) {
                    lc.setAccountId(accountIdForConversion);
                } else if (contactHandling != 'create_duplicate') {
                    // Fallback if contact merges but no account found
                    lc = new Database.LeadConvert();
                    lc.setLeadId(l.Id);
                    lc.setConvertedStatus(convertedStatusLabel);
                    lc.setDoNotCreateOpportunity(!this.createOpportunity);
                    lc.setOwnerId(l.OwnerId != null ? l.OwnerId : defaultOwnerId);
                }

                conversions.add(lc);
                leadIdsBeingConverted.add(l.Id);
                conversionEmails.add(email);
                emailsHandledInScope.add(email);
                continue;
            }

            Database.LeadConvert lc = new Database.LeadConvert();
            lc.setLeadId(l.Id);
            lc.setConvertedStatus(convertedStatusLabel);
            lc.setDoNotCreateOpportunity(!this.createOpportunity);
            lc.setOwnerId(l.OwnerId != null ? l.OwnerId : defaultOwnerId);

            if (String.isNotBlank(l.Company) && accountHandling != 'create_new') {
                String comp = l.Company.trim().toLowerCase();
                if (companyToAccount.containsKey(comp)) {
                    lc.setAccountId(companyToAccount.get(comp));
                }
            }

            conversions.add(lc);
            leadIdsBeingConverted.add(l.Id);
            conversionEmails.add(email);
            emailsHandledInScope.add(email);
        }

        if (!contactsToUpdate.isEmpty()) {
            Database.update(contactsToUpdate, false);
        }

        if (!conversions.isEmpty()) {
            List<Database.LeadConvertResult> results = Database.convertLead(conversions, false);
            List<Contact> convertedContactsToUpdate = new List<Contact>();

            for (Integer i = 0; i < results.size(); i++) {
                if (results[i].isSuccess()) {
                    successCount++;
                    processedEmailsAcrossBatch.add(conversionEmails[i]);

                    if (contactRecordTypeId != null) {
                        Id convertedContactId = results[i].getContactId();
                        if (convertedContactId != null) {
                            convertedContactsToUpdate.add(new Contact(
                                Id = convertedContactId,
                                RecordTypeId = contactRecordTypeId
                            ));
                        }
                    }
                } else {
                    failureCount++;
                }
            }
            if (!convertedContactsToUpdate.isEmpty()) {
                Database.update(convertedContactsToUpdate, false);
            }
        }
    }

    public void finish(Database.BatchableContext bc) {
        AsyncApexJob job = [
            SELECT Id, Status, NumberOfErrors, JobItemsProcessed, TotalJobItems, CreatedBy.Email
            FROM AsyncApexJob
            WHERE Id = :bc.getJobId()
        ];

        System.debug(
            'BatchConvertLeads2 Done | ' +
            'Success: '  + successCount  + ' | ' +
            'Skipped: '  + skippedCount  + ' | ' +
            'Failed: '   + failureCount
        );

        if (String.isNotBlank(notifyEmail)) {
            Messaging.SingleEmailMessage mail = new Messaging.SingleEmailMessage();
            mail.setToAddresses(new String[] { notifyEmail });
            mail.setSubject('Lead Conversion Batch Completed');
            mail.setPlainTextBody(
                'The Batch Lead Conversion job has completed.\n\n' +
                'Status: ' + job.Status + '\n' +
                'Success: ' + successCount + '\n' +
                'Skipped: ' + skippedCount + '\n' +
                'Failed: ' + failureCount + '\n' +
                'Total Job Items: ' + job.TotalJobItems
            );
            try {
                Messaging.sendEmail(new Messaging.SingleEmailMessage[] { mail });
            } catch(Exception e) {
                System.debug('Error sending email: ' + e.getMessage());
            }
        }
    }

    private static String normalizeEmail(String email) {
        return String.isBlank(email) ? null : email.trim().toLowerCase();
    }

    private static Contact buildContactUpdateFromLead(Lead lead, Contact existingContact, String handlingStr) {
        Contact updateRecord = new Contact(Id = existingContact.Id);
        Boolean hasChanges = false;
        Boolean forceOverwrite = (handlingStr == 'overwrite_all');

        hasChanges = copyField(updateRecord, Contact.Phone, existingContact.Phone, lead.Phone, forceOverwrite) || hasChanges;
        hasChanges = copyField(updateRecord, Contact.MobilePhone, existingContact.MobilePhone, lead.MobilePhone, forceOverwrite) || hasChanges;
        hasChanges = copyField(updateRecord, Contact.MailingStreet, existingContact.MailingStreet, lead.Street, forceOverwrite) || hasChanges;
        hasChanges = copyField(updateRecord, Contact.MailingCity, existingContact.MailingCity, lead.City, forceOverwrite) || hasChanges;
        hasChanges = copyField(updateRecord, Contact.MailingState, existingContact.MailingState, lead.State, forceOverwrite) || hasChanges;
        hasChanges = copyField(updateRecord, Contact.MailingPostalCode, existingContact.MailingPostalCode, lead.PostalCode, forceOverwrite) || hasChanges;
        hasChanges = copyField(updateRecord, Contact.MailingCountry, existingContact.MailingCountry, lead.Country, forceOverwrite) || hasChanges;
        hasChanges = copyField(updateRecord, Contact.Title, existingContact.Title, lead.Title, forceOverwrite) || hasChanges;
        hasChanges = copyField(updateRecord, Contact.Description, existingContact.Description, lead.Description, forceOverwrite) || hasChanges;
        hasChanges = copyField(updateRecord, Contact.LeadSource, existingContact.LeadSource, lead.LeadSource, forceOverwrite) || hasChanges;
        hasChanges = copyField(updateRecord, Contact.Fax, existingContact.Fax, lead.Fax, forceOverwrite) || hasChanges;

        return hasChanges ? updateRecord : null;
    }

    private static Boolean copyField(
        SObject target,
        SObjectField field,
        String existingValue,
        String incomingValue,
        Boolean forceOverwrite
    ) {
        if (!forceOverwrite && String.isNotBlank(existingValue)) {
            return false;
        }
        if (String.isBlank(incomingValue)) {
            return false;
        }
        target.put(field, incomingValue.trim());
        return true;
    }
}
