const fs = require('fs');

const generateData = () => {
    let csv = "FirstName,LastName,Company,Title,Street,City,State,PostalCode,Country,Phone,Email,LeadSource,Industry,Rating,AnnualRevenue,SICCode__c,ProductInterest__c,Primary__c,CurrentGenerators__c,NumberofLocations__c\n";

    const firstNames = ["James", "John", "Robert", "Michael", "William", "David", "Richard", "Joseph", "Thomas", "Charles", "Mary", "Patricia", "Jennifer", "Linda", "Elizabeth", "Barbara", "Susan", "Jessica", "Sarah", "Karen"];
    const lastNames = ["Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin"];
    const companies = ["Acme Corp", "Globex", "Initech", "Umbrella Corp", "Stark Industries", "Wayne Enterprises", "Cyberdyne Systems", "Massive Dynamic", "Hooli", "Pied Piper"];
    const cities = ["New York", "San Francisco", "Austin", "Seattle", "Chicago", "Boston", "Denver", "Miami"];
    const states = ["NY", "CA", "TX", "WA", "IL", "MA", "CO", "FL"];
    const industries = ["Agriculture", "Technology", "Finance", "Healthcare", "Manufacturing", "Energy", "Education"];
    const leadSources = ["Web", "Phone Inquiry", "Partner Referral", "Purchased List", "Other"];

    for (let i = 1; i <= 200; i++) {
        const fName = firstNames[Math.floor(Math.random() * firstNames.length)];
        const lName = lastNames[Math.floor(Math.random() * lastNames.length)] + i; // guarantee uniqueness
        const company = companies[Math.floor(Math.random() * companies.length)] + " " + Math.floor(Math.random() * 100);
        const title = "Director";
        const email = `${fName.toLowerCase()}.${lName.toLowerCase()}@${company.replace(/\s+/g, '').toLowerCase()}.com`;
        const phone = `555-01${Math.floor(10 + Math.random() * 90)}`;
        const city = cities[Math.floor(Math.random() * cities.length)];
        const state = states[Math.floor(Math.random() * states.length)];
        const industry = industries[Math.floor(Math.random() * industries.length)];
        const source = leadSources[Math.floor(Math.random() * leadSources.length)];
        
        const row = [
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
            email,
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
        
        csv += row.join(',') + "\n";
    }

    return csv;
};

const csvData = generateData();
fs.writeFileSync('TestLeads_200.csv', csvData);
console.log('Successfully generated TestLeads_200.csv');
