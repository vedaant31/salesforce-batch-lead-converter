const fs = require('fs');

const generateData = () => {
    let csv = "FirstName,LastName,Company,Title,Street,City,State,PostalCode,Country,Phone,Email,LeadSource,Industry,Rating,AnnualRevenue,SICCode__c,ProductInterest__c,Primary__c,CurrentGenerators__c,NumberofLocations__c\n";

    const firstNames = ["James", "John", "Robert", "Michael", "William", "David", "Richard", "Joseph", "Thomas", "Charles", "Mary", "Patricia", "Jennifer", "Linda", "Elizabeth", "Barbara", "Susan", "Jessica", "Sarah", "Karen"];
    const lastNames = ["Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin"];
    const baseCompanies = ["Acme Corp", "Globex", "Initech", "Umbrella Corp", "Stark Industries", "Wayne Enterprises", "Cyberdyne Systems", "Massive Dynamic", "Hooli", "Pied Piper"];
    const specialCompanies = ["O'Reilly Auto", "Smith & Co. LLC", "Johnson-Meyers (Inc)", "B&B Hardware"];
    const cities = ["New York", "San Francisco", "Austin", "Seattle", "Chicago", "Boston", "Denver", "Miami"];
    const states = ["NY", "CA", "TX", "WA", "IL", "MA", "CO", "FL"];
    const industries = ["Agriculture", "Technology", "Finance", "Healthcare", "Manufacturing", "Energy", "Education"];
    const leadSources = ["Web", "Phone Inquiry", "Partner Referral", "Purchased List", "Other"];

    let allRows = [];

    const generateRow = (fName, lName, company, title, email) => {
        const phone = `555-01${Math.floor(10 + Math.random() * 90)}`;
        const city = cities[Math.floor(Math.random() * cities.length)];
        const state = states[Math.floor(Math.random() * states.length)];
        const industry = industries[Math.floor(Math.random() * industries.length)];
        const source = leadSources[Math.floor(Math.random() * leadSources.length)];
        
        return [
            fName,
            lName,
            company,
            title,
            "123 Main St",
            city,
            state,
            "10001",
            "USA",
            phone,
            email, // Let email be deterministic based on params or explicitly provided
            source,
            industry,
            "Hot",
            Math.floor(Math.random() * 10000000), // AnnualRevenue
            "2768", // SICCode
            "GC5000 series", // ProductInterest
            "Yes", // Primary
            "All", // CurrentGenerators
            Math.floor(1 + Math.random() * 50) // NumberofLocations
        ];
    };

    const cleanStr = (s) => s.replace(/[^a-zA-Z]/g, '').toLowerCase();

    // 1. Net New Unique Leads (150 records)
    for (let i = 1; i <= 150; i++) {
        const fName = firstNames[Math.floor(Math.random() * firstNames.length)];
        const lName = lastNames[Math.floor(Math.random() * lastNames.length)] + "_U" + i;
        const company = baseCompanies[Math.floor(Math.random() * baseCompanies.length)] + " Unique " + i;
        const email = `${cleanStr(fName)}.${cleanStr(lName)}@${cleanStr(company)}.com`;
        allRows.push(generateRow(fName, lName, company, "Director", email));
    }

    // 2. Multi-Contact Account Matches (150 records: 30 companies x 5 contacts)
    for (let i = 1; i <= 30; i++) {
        const company = "MultiGrouping Company " + i;
        for (let j = 1; j <= 5; j++) {
            const fName = firstNames[Math.floor(Math.random() * firstNames.length)];
            const lName = lastNames[Math.floor(Math.random() * lastNames.length)] + "_MC" + i + "_" + j;
            const email = `${cleanStr(fName)}.${cleanStr(lName)}@${cleanStr(company)}.com`;
            allRows.push(generateRow(fName, lName, company, "Manager", email));
        }
    }

    // 3. Contact Duplicates - Exact Matches (100 records: 50 leads x 2 copies)
    for (let i = 1; i <= 50; i++) {
        const fName = firstNames[Math.floor(Math.random() * firstNames.length)];
        const lName = lastNames[Math.floor(Math.random() * lastNames.length)] + "_D" + i;
        const company = "Duplicate Test Corp " + i;
        const email = `${cleanStr(fName)}.${cleanStr(lName)}@${cleanStr(company)}.com`;
        
        const row = generateRow(fName, lName, company, "VP", email);
        allRows.push(row);
        // Add exact same row again
        allRows.push([...row]); // copy to avoid reference issues if we mutated it
    }

    // 4. Special Characters Companies (50 records)
    for (let i = 1; i <= 50; i++) {
        const fName = firstNames[Math.floor(Math.random() * firstNames.length)];
        const lName = lastNames[Math.floor(Math.random() * lastNames.length)] + "_SC" + i;
        const company = specialCompanies[Math.floor(Math.random() * specialCompanies.length)] + " No. " + i;
        const email = `${cleanStr(fName)}.${cleanStr(lName)}@specialtest.com`;
        allRows.push(generateRow(fName, lName, company, "Specialist", email));
    }

    // 5. Email Updates / Name Variation (50 records: 25 distinct emails x 2 variations)
    for (let i = 1; i <= 25; i++) {
        const fName = firstNames[Math.floor(Math.random() * firstNames.length)];
        const lName = lastNames[Math.floor(Math.random() * lastNames.length)] + "_EV" + i;
        const company = "Variation Corp " + i;
        const email = `fixed.variation${i}@variationcorp.com`;
        
        // Variation 1
        allRows.push(generateRow(fName, lName, company, "Title A", email));
        
        // Variation 2 - same email, different Title and slightly modified name
        const altFName = "Var" + fName;
        allRows.push(generateRow(altFName, lName, company, "Title B", email));
    }

    // Shuffle the array so duplicates and groupings aren't strictly contiguous, simulates a real list better
    for (let i = allRows.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [allRows[i], allRows[j]] = [allRows[j], allRows[i]];
    }

    // Construct final CSV
    for (const row of allRows) {
        csv += row.join(',') + "\n";
    }

    return csv;
};

const csvData = generateData();
fs.writeFileSync('TestLeads_500.csv', csvData);
console.log(`Successfully generated TestLeads_500.csv with 500 records`);
