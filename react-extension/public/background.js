// Keep track of the resolved active domain
let activeApiDomain = null;
let activeOrgPrefix = null;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'checkConnection') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0];
      if (!activeTab || !activeTab.url || (!activeTab.url.includes("force.com") && !activeTab.url.includes("salesforce"))) {
        sendResponse({ connected: false });
        return;
      }
      try {
        const urlObj = new URL(activeTab.url);
        activeOrgPrefix = urlObj.hostname.split('.')[0];
        
        if (urlObj.hostname.includes('.lightning.force.com')) {
           activeApiDomain = urlObj.hostname.replace('.lightning.force.com', '.my.salesforce.com');
        } else if (urlObj.hostname.includes('.salesforce-setup.com')) {
           activeApiDomain = urlObj.hostname.replace('.salesforce-setup.com', '.salesforce.com');
        } else {
           activeApiDomain = urlObj.hostname;
        }

        chrome.cookies.getAll({ name: "sid" }, (cookies) => {
          const orgCookies = cookies.filter(c => c.domain.includes(activeOrgPrefix));
          if (orgCookies.length > 0) {
            sendResponse({ connected: true });
          } else {
            sendResponse({ connected: false });
          }
        });
      } catch (e) {
        sendResponse({ connected: false });
      }
    });
    return true; // Keep channel open
  }

  if (request.action === 'runBatch') {
    if (!activeApiDomain || !activeOrgPrefix) {
      sendResponse({ success: false, error: 'No active Salesforce domain registered.' });
      return;
    }

    // Try all session cookies for this org until one successfully authenticates
    chrome.cookies.getAll({ name: "sid" }, async (cookies) => {
      const orgCookies = cookies.filter(c => c.domain.includes(activeOrgPrefix));
      
      if (orgCookies.length === 0) {
         sendResponse({ success: false, error: 'No session cookies found for this org.' });
         return;
      }

      let lastError = null;

      for (let cookie of orgCookies) {
         try {
            const url = `https://${activeApiDomain}/services/apexrest/LeadConversionExtension`;
            const res = await fetch(url, {
              method: 'POST',
              headers: {
                'Authorization': 'Bearer ' + cookie.value,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify(request.payload)
            });

            const text = await res.text();
            
            try {
              const data = JSON.parse(text);
              if (Array.isArray(data) && data.length > 0) {
                 if (data[0].errorCode === 'INVALID_SESSION_ID') {
                     lastError = 'INVALID_SESSION_ID';
                     continue; // Try next cookie
                 }
                 // If it's a different Salesforce error, surface it immediately and stop
                 sendResponse({ success: false, error: `${data[0].errorCode}: ${data[0].message} (Domain: ${activeApiDomain})` });
                 return;
              }
              if (data && data.jobId) {
                 sendResponse({ success: true, jobId: data.jobId });
                 return;
              }
              lastError = data.message || text;
            } catch(e) {
              if (res.status === 401) {
                 lastError = 'HTTP 401 Unauthorized';
                 continue; // Try next cookie
              }
              lastError = `HTTP ${res.status}: ${text}`;
            }
         } catch(e) {
            lastError = e.toString();
         }
      }

      // If loop finishes without returning, all cookies failed
      sendResponse({ success: false, error: `All ${orgCookies.length} session tokens failed. Last error: ${lastError}` });
    });

    return true;
  }
});
