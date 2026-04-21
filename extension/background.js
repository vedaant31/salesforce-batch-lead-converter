let cachedSession = {
  sid: null,
  domain: null
};

// Check cookies when requested
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'checkConnection') {
    getSalesforceSession().then(session => {
      if (session.sid) {
        cachedSession = session;
        sendResponse({ connected: true });
      } else {
        sendResponse({ connected: false });
      }
    });
    return true; // Keep message channel open for async response
  }

  if (request.action === 'runBatch') {
    if (!cachedSession.sid) {
      sendResponse({ success: false, error: 'No active Salesforce session found.' });
      return;
    }

    // Call the newly created Apex REST endpoint
    const url = `https://${cachedSession.domain}/services/apexrest/LeadConversionExtension`;
    
    fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + cachedSession.sid,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request.payload)
    })
    .then(res => res.json())
    .then(data => {
      if (data && data.jobId) {
        sendResponse({ success: true, jobId: data.jobId });
      } else {
        sendResponse({ success: false, error: data.message || 'Failed to start batch.' });
      }
    })
    .catch(err => {
      sendResponse({ success: false, error: err.toString() });
    });

    return true;
  }
});

async function getSalesforceSession() {
  return new Promise((resolve) => {
    chrome.cookies.getAll({ name: "sid" }, (cookies) => {
      const sfCookie = cookies.find(c => c.domain.includes("salesforce.com") || c.domain.includes("force.com"));
      if (sfCookie) {
        resolve({ sid: sfCookie.value, domain: sfCookie.domain.replace(/^\./, '') });
      } else {
        resolve({ sid: null, domain: null });
      }
    });
  });
}
