# Salesforce Batch Lead Converter

A complete solution for converting large batches of Salesforce Leads (up to 100,000+ records) efficiently using a custom Chrome Extension and a dynamic Salesforce Apex backend.

## Features

- **Dynamic Batch Processing:** Offloads heavy lead conversion logic to a highly scalable Salesforce Batch Apex process.
- **Configurable Settings via Chrome Extension:** A custom-built Chrome Extension provides an intuitive UI to:
  - Match and attach to existing Accounts.
  - Choose Contact merging rules.
  - Set Lead conversion statuses and notifications.
- **Seamless Integrations:** The Chrome extension communicates securely with a custom Apex REST API (`LeadConvertAPI.cls`).
- **Test Data Generation:** Includes NodeJS scripts and sample CSVs to generate 500+ realistic Salesforce test leads covering various conversion scenarios (duplicate detection, merging, new account creation).

## Project Structure

This repository is organized into the following key components:

1. **`react-extension/`**: The modern, React-based version of the Chrome extension (built with Vite).
2. **`extension/`**: The vanilla JavaScript-based version of the Chrome extension.
3. **`BatchConvertLeads2.cls` & `LeadConvertAPI.cls`**: The Salesforce Apex backend responsible for receiving API requests and triggering the Lead conversion batch job.
4. **`generate_test_leads_500.js`**: A Node.js script to generate thousands of complex lead structures for testing edge cases.
5. **Test Data CSVs (`TestLeads_500.csv` / `TestLeads_200.csv`)**: Sample records that can be imported to Salesforce for testing.
6. **`LeadObjectSchema.json`**: Schema outline for the Lead object mapped back to the UI.

## Getting Started

### 1. Salesforce Deployment
- Deploy `BatchConvertLeads2.cls` and `LeadConvertAPI.cls` to your Salesforce org.
- Ensure your Salesforce environment allows REST API access.
- Make sure proper permissions are granted to the user running the Batch Apex.

### 2. Running the Extension Locally
- Navigate to the `react-extension` directory.
- Run `npm install` to install dependencies.
- Run `npm run build` to generate the `dist` folder.
- Go to `chrome://extensions/` in your Chrome browser.
- Enable "Developer mode".
- Click "Load unpacked" and select the `react-extension/dist` folder.

### 3. Testing with Data
- Use Salesforce Data Loader or the Data Import Wizard to insert the `TestLeads_500.csv` records.
- Use the Extension to select the newly created leads, configure the batch, and watch the converted accounts/contacts in Salesforce.

## Technologies Used
- **Frontend:** React, HTML, CSS, Vite, Chrome Extension API
- **Backend:** Salesforce Apex, SOQL, Apex REST
- **Testing:** Node.js (for data generation)
