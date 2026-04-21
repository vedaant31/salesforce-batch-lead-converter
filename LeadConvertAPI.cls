@RestResource(urlMapping='/LeadConversionExtension')
global with sharing class LeadConvertAPI {

    global class ConvertRequest {
        public String contactHandling;
        public String accountHandling;
        public Boolean createOpportunity;
        public String notifyEmail;
    }

    global class ConvertResponse {
        public String jobId;
        public String message;
        public Boolean success;

        public ConvertResponse(Boolean success, String jobId, String message) {
            this.success = success;
            this.jobId = jobId;
            this.message = message;
        }
    }

    @HttpPost
    global static ConvertResponse startBatchConversion() {
        RestRequest req = RestContext.request;
        String requestBodyStr = req.requestBody.toString();

        try {
            ConvertRequest payload = (ConvertRequest) JSON.deserializeStrict(requestBodyStr, ConvertRequest.class);

            BatchConvertLeads2 batchJob = new BatchConvertLeads2(
                payload.contactHandling,
                payload.accountHandling,
                payload.createOpportunity,
                payload.notifyEmail
            );

            // Passing 100 as the scope size since Database.convertLead takes significant DML and CPU time.
            Id jobId = Database.executeBatch(batchJob, 100);

            return new ConvertResponse(true, String.valueOf(jobId), 'Batch started successfully.');
        } catch (Exception e) {
            return new ConvertResponse(false, null, e.getMessage());
        }
    }
}
