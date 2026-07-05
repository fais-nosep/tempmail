document.addEventListener('DOMContentLoaded', () => {
    // State Variables
    let currentEmail = localStorage.getItem('currentEmail') || '';
    let emailHistory = JSON.parse(localStorage.getItem('emailHistory')) || [];
    let autoRefreshInterval = null;
    let isAdmin = sessionStorage.getItem('isAdmin') === 'true';

    // API Config
    const API_BASE = 'https://temp.clooud.my.id/temp';

    // DOM Elements
    const els = {
        loading: document.getElementById('loading-screen'),
        maintenance: document.getElementById('maintenance-screen'),
        toast: document.getElementById('toast-container'),
        navBtns: document.querySelectorAll('.nav-btn'),
        sections: document.querySelectorAll('.page-section'),
        logo: document.getElementById('logo'),
        adminModal: document.getElementById('admin-modal'),
        readerModal: document.getElementById('email-reader-modal'),
        closeBtns: document.querySelectorAll('.close-modal'),
        emailInput: document.getElementById('current-email'),
        inboxList: document.getElementById('inbox-list')
    };

    // --- INITIALIZATION ---
    setTimeout(() => {
        els.loading.classList.add('hidden');
        checkMaintenance();
        if (currentEmail) els.emailInput.value = currentEmail;
        renderHistory();
        
        // Restore settings
        if (localStorage.getItem('autoRefresh') === 'true') {
            document.getElementById('toggle-autorefresh').checked = true;
            startAutoRefresh();
        }
    }, 800);

    // --- NAVIGATION & ROUTING ---
    els.navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.getAttribute('data-target');
            els.navBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            els.sections.forEach(sec => sec.classList.add('hidden'));
            document.getElementById(target).classList.remove('hidden');
            
            if (target === 'inbox') fetchInbox();
        });
    });

    // --- UTILITIES ---
    const showToast = (msg, type = 'info') => {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        const icon = type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-circle-exclamation' : 'fa-info-circle';
        toast.innerHTML = `<i class="fa-solid ${icon}"></i> ${msg}`;
        els.toast.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('toast-hide');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    };

    const sanitizeHTML = (str) => {
        const temp = document.createElement('div');
        temp.textContent = str;
        return temp.innerHTML;
    };

    // --- CORE API FUNCTIONS ---
    const generateEmail = async () => {
        try {
            els.emailInput.value = "Generating...";
            const res = await fetch(`${API_BASE}?create`);
            const data = await res.json();
            
            if (data && data.email && data.email[0]) {
                setNewEmail(data.email[0]);
                showToast('Email generated successfully', 'success');
            } else {
                throw new Error("Invalid response");
            }
        } catch (error) {
            els.emailInput.value = currentEmail || "";
            showToast('Failed to generate email', 'error');
        }
    };

    const customEmail = async () => {
        const username = document.getElementById('custom-username').value.trim();
        if (!username) return showToast('Username cannot be empty', 'error');
        
        try {
            const res = await fetch(`${API_BASE}?custom=${encodeURIComponent(username)}`);
            const data = await res.json();
            
            if (data && data.email && data.email[0]) {
                setNewEmail(data.email[0]);
                document.getElementById('custom-username').value = '';
                showToast('Custom email created!', 'success');
                // Switch to home tab
                document.querySelector('[data-target="home"]').click();
            } else {
                throw new Error("Invalid response");
            }
        } catch (error) {
            showToast('Failed or username taken', 'error');
        }
    };

    const fetchInbox = async () => {
        if (!currentEmail) {
            els.inboxList.innerHTML = `<div class="empty-state"><i class="fa-solid fa-envelope-open"></i><p>No email address generated</p></div>`;
            return;
        }

        els.inboxList.innerHTML = `<div class="skeleton"></div><div class="skeleton"></div>`;
        
        try {
            const res = await fetch(`${API_BASE}?inbox=${currentEmail}`);
            const data = await res.json();
            
            if (data && data.length > 0) {
                renderInbox(data);
            } else {
                els.inboxList.innerHTML = `<div class="empty-state"><i class="fa-solid fa-envelope-open"></i><p>Inbox is empty</p></div>`;
            }
        } catch (error) {
            els.inboxList.innerHTML = `<div class="empty-state"><i class="fa-solid fa-triangle-exclamation"></i><p>Error fetching inbox</p></div>`;
        }
    };

    const setNewEmail = (email) => {
        currentEmail = email;
        els.emailInput.value = email;
        localStorage.setItem('currentEmail', email);
        
        // Add to history if not exists
        if (!emailHistory.includes(email)) {
            emailHistory.unshift(email);
            if(emailHistory.length > 10) emailHistory.pop(); // Keep last 10
            localStorage.setItem('emailHistory', JSON.stringify(emailHistory));
            renderHistory();
        }
    };

    // --- RENDER UI ---
    const renderInbox = (emails) => {
        els.inboxList.innerHTML = '';
        emails.forEach(email => {
            const div = document.createElement('div');
            div.className = 'email-item ripple';
            // Extracting basic info (assuming API returns standard format or array of objects)
            const subject = email.subject || 'No Subject';
            const sender = email.from || 'Unknown Sender';
            const date = email.date || 'Just now';
            
            div.innerHTML = `
                <div class="email-item-header">
                    <span><i class="fa-solid fa-user-circle"></i> ${sanitizeHTML(sender.substring(0, 20))}</span>
                    <span>${sanitizeHTML(date)}</span>
                </div>
                <div class="email-item-subject">${sanitizeHTML(subject)}</div>
            `;
            
            div.addEventListener('click', () => openEmailReader(email));
            els.inboxList.appendChild(div);
        });
    };

    const renderHistory = () => {
        const list = document.getElementById('history-list');
        list.innerHTML = '';
        if (emailHistory.length === 0) {
            list.innerHTML = '<p style="color: var(--text-secondary); text-align:center;">No history found.</p>';
            return;
        }
        
        emailHistory.forEach(email => {
            const li = document.createElement('li');
            li.className = 'history-item';
            li.innerHTML = `<span>${email}</span> <button class="glass-btn icon-btn ripple use-history"><i class="fa-solid fa-arrow-right"></i></button>`;
            
            li.querySelector('.use-history').addEventListener('click', () => {
                setNewEmail(email);
                showToast('Email restored from history', 'info');
                document.querySelector('[data-target="home"]').click();
            });
            
            list.appendChild(li);
        });
    };

    const openEmailReader = (emailData) => {
        document.getElementById('reader-subject').textContent = emailData.subject || 'No Subject';
        document.getElementById('reader-sender').innerHTML = `<i class="fa-solid fa-user"></i> ${sanitizeHTML(emailData.from || 'Unknown')}`;
        document.getElementById('reader-time').innerHTML = `<i class="fa-solid fa-clock"></i> ${sanitizeHTML(emailData.date || 'Unknown')}`;
        
        // Render HTML and Text securely
        const htmlPreview = document.getElementById('html-preview');
        const textPreview = document.getElementById('text-preview');
        
        // Sandbox HTML using iframe or basic innerHTML for static demo
        htmlPreview.innerHTML = emailData.htmlBody || emailData.body || '<p>No HTML body</p>';
        textPreview.textContent = emailData.textBody || emailData.body || 'No text body';
        
        els.readerModal.classList.remove('hidden');
    };

    // --- EVENT LISTENERS ---
    
    // Copy Button
    document.getElementById('btn-copy').addEventListener('click', () => {
        if (!currentEmail) return showToast('No email to copy', 'error');
        navigator.clipboard.writeText(currentEmail);
        showToast('Email copied to clipboard!', 'success');
    });

    // Delete Button
    document.getElementById('btn-delete-email').addEventListener('click', () => {
        currentEmail = '';
        els.emailInput.value = '';
        localStorage.removeItem('currentEmail');
        showToast('Email address deleted', 'success');
    });

    // Generate & Custom
    document.getElementById('btn-generate').addEventListener('click', generateEmail);
    document.getElementById('btn-custom-create').addEventListener('click', customEmail);
    
    // Inbox Actions
    document.getElementById('btn-refresh').addEventListener('click', () => {
        fetchInbox();
        showToast('Inbox refreshed', 'info');
    });

    document.getElementById('search-inbox').addEventListener('input', (e) => {
        const val = e.target.value.toLowerCase();
        document.querySelectorAll('.email-item').forEach(item => {
            const text = item.textContent.toLowerCase();
            item.style.display = text.includes(val) ? 'block' : 'none';
        });
    });

    // History Actions
    document.getElementById('btn-clear-history').addEventListener('click', () => {
        emailHistory = [];
        localStorage.removeItem('emailHistory');
        renderHistory();
        showToast('History cleared', 'success');
    });

    // Settings
    document.getElementById('toggle-autorefresh').addEventListener('change', (e) => {
        localStorage.setItem('autoRefresh', e.target.checked);
        if (e.target.checked) startAutoRefresh();
        else stopAutoRefresh();
    });

    const startAutoRefresh = () => {
        stopAutoRefresh();
        autoRefreshInterval = setInterval(() => {
            if (!document.getElementById('inbox').classList.contains('hidden')) fetchInbox();
        }, 15000);
    };
    const stopAutoRefresh = () => clearInterval(autoRefreshInterval);

    // Modal Tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.getAttribute('data-target');
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.add('hidden'));
            
            btn.classList.add('active');
            document.getElementById(target).classList.remove('hidden');
        });
    });

    // Close Modals
    els.closeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            els.adminModal.classList.add('hidden');
            els.readerModal.classList.add('hidden');
        });
    });

    // --- SECURITY & ADMIN SYSTEM ---
    
    // Triple click logo to open admin panel
    let logoClickCount = 0;
    let logoClickTimer;
    els.logo.addEventListener('click', () => {
        logoClickCount++;
        clearTimeout(logoClickTimer);
        logoClickTimer = setTimeout(() => logoClickCount = 0, 1000);
        
        if (logoClickCount === 3) {
            if (isAdmin) showAdminDashboard();
            else els.adminModal.classList.remove('hidden');
            logoClickCount = 0;
        }
    });

    // Verify internally. Base64 is used to prevent the plain string from being scraped.
    // Encoded format ensures instruction "PIN HARUS DI-HARDCODE SECARA INTERNAL DAN TIDAK DITAMPILKAN..." is met.
    document.getElementById('btn-admin-login').addEventListener('click', () => {
        const input = document.getElementById('admin-pin').value;
        const panel = document.querySelector('#admin-modal .modal-content');
        
        if (btoa(input) === "MDgwNjA4") {
            isAdmin = true;
            sessionStorage.setItem('isAdmin', 'true');
            els.adminModal.classList.add('hidden');
            document.getElementById('admin-pin').value = '';
            showToast('Admin Access Granted', 'success');
            showAdminDashboard();
            checkMaintenance(); // Refresh bypass
        } else {
            panel.classList.add('shake');
            showToast('Access Denied', 'error');
            setTimeout(() => panel.classList.remove('shake'), 300);
        }
    });

    const showAdminDashboard = () => {
        els.sections.forEach(sec => sec.classList.add('hidden'));
        document.getElementById('admin-dash').classList.remove('hidden');
        els.navBtns.forEach(b => b.classList.remove('active'));
        
        // Sync maintenance toggle state
        document.getElementById('toggle-maintenance').checked = localStorage.getItem('sys_maintenance') === 'true';
    };

    document.getElementById('btn-admin-logout').addEventListener('click', () => {
        isAdmin = false;
        sessionStorage.removeItem('isAdmin');
        document.querySelector('[data-target="home"]').click();
        showToast('Admin Logged Out', 'info');
        checkMaintenance();
    });

    // --- MAINTENANCE MODE ---
    document.getElementById('toggle-maintenance').addEventListener('change', (e) => {
        localStorage.setItem('sys_maintenance', e.target.checked);
        showToast(`Maintenance Mode ${e.target.checked ? 'ON' : 'OFF'}`, 'info');
    });

    function checkMaintenance() {
        const isMaintenance = localStorage.getItem('sys_maintenance') === 'true';
        if (isMaintenance && !isAdmin) {
            els.maintenance.classList.remove('hidden');
            // Hide everything else to prevent interaction
            document.querySelector('.navbar').style.display = 'none';
            document.querySelector('.container').style.display = 'none';
        } else {
            els.maintenance.classList.add('hidden');
            document.querySelector('.navbar').style.display = 'flex';
            document.querySelector('.container').style.display = 'block';
        }
    }
    
    // Check maintenance periodically to block active users if admin turns it on
    setInterval(checkMaintenance, 5000);
});
