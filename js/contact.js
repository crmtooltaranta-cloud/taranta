// /* ══════════════════════════════════════════════════════════════
//    contact.js — Taranta Consultancy  (FINAL v3)
//    ──────────────────────────────────────────────────────────────
//    APPROACH: Cloudinary + Web3Forms (both 100% free, no card)

//    How it works:
//      Step 1 → Resume file uploads directly to Cloudinary (free)
//      Step 2 → Cloudinary returns a public URL for the file
//      Step 3 → Web3Forms sends you an email with that clickable link
//      Step 4 → You click the link in the email to open/download the resume

//    ── SETUP (one-time, ~5 minutes) ────────────────────────────

//    A) CLOUDINARY (stores the actual file):
//       1. https://cloudinary.com → sign up free (no credit card)
//       2. Dashboard → copy your  Cloud Name
//          → paste below as  CLOUDINARY_CLOUD_NAME
//       3. Settings → Upload → Upload Presets → Add Upload Preset
//          · Signing Mode  =  "Unsigned"
//          · Save → copy the preset name
//          → paste below as  CLOUDINARY_UPLOAD_PRESET

//    B) WEB3FORMS (sends the notification email with resume link):
//       1. https://web3forms.com → enter careers@tarantaconsultancy.com
//       2. Create Access Key → copy it
//          → paste below as  WEB3FORMS_ACCESS_KEY

//    C) EmailJS (contact inquiry form) — no changes, already works.
//    ══════════════════════════════════════════════════════════════ */

// /* ── Cloudinary ── */
// const CLOUDINARY_CLOUD_NAME    = 'm6wonkim';       // ← e.g. 'dxyz1234'
// const CLOUDINARY_UPLOAD_PRESET = 'taranta_resumes';    // ← e.g. 'taranta_resumes'

// /* ── Web3Forms ── */
// const WEB3FORMS_ACCESS_KEY = 'b7493689-70ee-427f-aee3-d20c79e47435'; // ← from web3forms.com

// /* ── EmailJS (contact form — unchanged) ── */
// const EMAILJS_SERVICE_ID  = 'service_5leda43';
// const EMAILJS_TEMPLATE_ID = 'template_axr83jo';
// const EMAILJS_PUBLIC_KEY  = '4WH5M14sIPlTfJutJ';

// /* ════════════════════════════════════════════════
//    CONTACT FORM SUBMIT  (EmailJS — unchanged)
//    ════════════════════════════════════════════════ */
// function handleSubmit(btn) {
//   const nameEl    = document.getElementById('contact-name');
//   const emailEl   = document.getElementById('contact-email');
//   const phoneEl   = document.getElementById('contact-phone');
//   const typeEl    = document.getElementById('contact-type');
//   const msgEl     = document.getElementById('contact-message');
//   const successEl = document.getElementById('form-success');
//   const errorEl   = document.getElementById('form-error');

//   const missing = [];
//   if (!nameEl.value.trim())  missing.push('Full Name');
//   if (!emailEl.value.trim()) missing.push('Email Address');
//   if (!typeEl.value)         missing.push('Inquiry Type');
//   if (!msgEl.value.trim())   missing.push('Message');

//   if (missing.length) {
//     showFormError(errorEl, `Please fill in: ${missing.join(', ')}`);
//     return;
//   }
//   if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEl.value.trim())) {
//     showFormError(errorEl, 'Please enter a valid email address.');
//     return;
//   }

//   btn.disabled = true;
//   btn.innerHTML = '<span class="btn-spinner"></span> Sending…';
//   hideEl(errorEl);

//   const params = {
//     from_name   : nameEl.value.trim(),
//     from_email  : emailEl.value.trim(),
//     phone       : phoneEl.value.trim() || 'Not provided',
//     inquiry_type: typeEl.value,
//     message     : msgEl.value.trim(),
//     to_email    : 'careers@tarantaconsultancy.com'

//   };

//   emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, params, EMAILJS_PUBLIC_KEY)
//     .then(() => {
//       btn.style.display = 'none';
//       successEl.style.display = 'block';
//       successEl.classList.add('form-success-anim');
//       [nameEl, emailEl, phoneEl, msgEl].forEach(el => el.value = '');
//       typeEl.selectedIndex = 0;
//     })
//     .catch(err => {
//       console.error('EmailJS error:', err);
//       btn.disabled = false;
//       btn.innerHTML = 'Send Message';
//       showFormError(errorEl, 'Something went wrong. Please email us directly at careers@tarantaconsultancy.com');
//     });
// }

// function showFormError(el, msg) {
//   el.textContent = msg;
//   el.style.display = 'block';
//   el.classList.add('form-error-shake');
//   setTimeout(() => el.classList.remove('form-error-shake'), 500);
// }
// function hideEl(el) { el.style.display = 'none'; }

// /* ════════════════════════════════════════════════
//    RESUME UPLOAD
//    Step 1 → upload file to Cloudinary → get URL
//    Step 2 → send name + email + URL via Web3Forms
//    ════════════════════════════════════════════════ */
// function initResumeUpload() {
//   const dropZone      = document.getElementById('resume-dropzone');
//   const fileInput     = document.getElementById('resume-file-input');
//   const statusWrap    = document.getElementById('resume-status');
//   const progressBar   = document.getElementById('resume-progress-bar');
//   const statusText    = document.getElementById('resume-status-text');
//   const fileIcon      = document.getElementById('resume-file-icon');
//   const fileName      = document.getElementById('resume-file-name');
//   const fileSize      = document.getElementById('resume-file-size');
//   const sendBtn       = document.getElementById('resume-send-btn');
//   const resumeNameEl  = document.getElementById('resume-applicant-name');
//   const resumeEmailEl = document.getElementById('resume-applicant-email');
//   const successEl     = document.getElementById('resume-success');
//   const errorEl       = document.getElementById('resume-error');

//   const ALLOWED_TYPES = [
//     'application/pdf',
//     'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
//     'application/msword',
//   ];
//   const ALLOWED_EXT = ['.pdf', '.docx', '.doc'];

//   let selectedFile = null;

//   /* ── Triggers ── */
//   /* File input is now outside the dropzone in the HTML, so no bubbling issue */
//   dropZone.addEventListener('click', () => fileInput.click());
//   fileInput.addEventListener('change', () => handleFile(fileInput.files[0]));

//   dropZone.addEventListener('dragover',  e => { e.preventDefault(); dropZone.classList.add('dragover'); });
//   dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
//   dropZone.addEventListener('drop', e => {
//     e.preventDefault();
//     dropZone.classList.remove('dragover');
//     handleFile(e.dataTransfer.files[0]);
//   });
//   dropZone.addEventListener('keydown', e => {
//     if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
//   });

//   /* ── Validate file ── */
//   function handleFile(file) {
//     if (!file) return;
//     hideEl(errorEl);
//     hideEl(successEl);

//     const ext = '.' + file.name.split('.').pop().toLowerCase();
//     if (!ALLOWED_TYPES.includes(file.type) && !ALLOWED_EXT.includes(ext)) {
//       showResumeError('Only PDF or DOCX files are accepted.');
//       fileInput.value = '';
//       return;
//     }
//     if (file.size > 10 * 1024 * 1024) {
//       showResumeError('File is too large. Maximum size is 10 MB.');
//       fileInput.value = '';
//       return;
//     }
//     selectedFile = file;
//     showFilePreview(file);
//   }

//   /* ── Preview UI ── */
//   function showFilePreview(file) {
//     const ext = file.name.split('.').pop().toLowerCase();
//     fileIcon.textContent = ext === 'pdf' ? '📄' : '📝';
//     fileName.textContent = file.name;
//     fileSize.textContent = formatBytes(file.size);

//     statusWrap.style.display = 'block';
//     statusWrap.classList.add('resume-status-anim');
//     progressBar.parentElement.style.display = 'block';
//     progressBar.style.width = '0%';
//     setTimeout(() => { progressBar.style.width = '30%'; }, 100);

//     statusText.textContent = 'File ready — fill in your details and click Send.';
//     sendBtn.style.display = 'inline-flex';
//   }

//   function formatBytes(b) {
//     if (b < 1024)          return b + ' B';
//     if (b < 1024 * 1024)   return (b / 1024).toFixed(1) + ' KB';
//     return (b / (1024 * 1024)).toFixed(1) + ' MB';
//   }

//   /* ════════════════════════════════════════════
//      SEND BUTTON — two-step pipeline
//      ════════════════════════════════════════════ */
//   sendBtn.addEventListener('click', async () => {
//     hideEl(errorEl);

//     const name  = resumeNameEl.value.trim();
//     const email = resumeEmailEl.value.trim();

//     if (!name || !email) {
//       showResumeError('Please enter your name and email before sending.');
//       return;
//     }
//     if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
//       showResumeError('Please enter a valid email address.');
//       return;
//     }
//     if (!selectedFile) {
//       showResumeError('Please select a file first.');
//       return;
//     }
//     if (CLOUDINARY_CLOUD_NAME    === 'YOUR_CLOUD_NAME'       ||
//         CLOUDINARY_UPLOAD_PRESET === 'YOUR_UPLOAD_PRESET'    ||
//         WEB3FORMS_ACCESS_KEY     === 'YOUR_WEB3FORMS_ACCESS_KEY') {
//       showResumeError(
//         'CV submission is not yet configured. Please email your CV to careers@tarantaconsultancy.com'
//       );
//       return;
//     }

//     /* ─── STEP 1: Upload to Cloudinary ─── */
//     sendBtn.disabled = true;
//     sendBtn.innerHTML = '<span class="btn-spinner"></span> Uploading resume…';
//     statusText.textContent = 'Step 1 of 2: Uploading your resume to secure storage…';

//     let resumeURL = '';

//     try {
//       const cfd = new FormData();
//       cfd.append('file',          selectedFile);
//       cfd.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
//       /* Store with a readable filename: resumes/John_Doe_1234567890.pdf */
//       cfd.append('public_id',
//         `resumes/${name.replace(/\s+/g, '_')}_${Date.now()}`);

//       /* Animate bar 30 → 75% during the actual upload */
//       let pct = 30;
//       const ticker = setInterval(() => {
//         pct = Math.min(pct + 2, 75);
//         progressBar.style.width = pct + '%';
//       }, 150);

//       const res  = await fetch(
//         `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/raw/upload`,
//         { method: 'POST', body: cfd }
//       );
//       clearInterval(ticker);

//       if (!res.ok) {
//         const err = await res.json().catch(() => ({}));
//         throw new Error(err?.error?.message || `Cloudinary error (HTTP ${res.status})`);
//       }

//       const data = await res.json();

//       /* Use the secure_url directly — fl_attachment breaks raw files on Chrome/Edge.
//          The link in the email is a direct Cloudinary URL which downloads correctly. */
//       resumeURL = data.secure_url;

//       progressBar.style.width = '80%';
//       statusText.textContent  = 'Step 2 of 2: Sending notification email…';
//       sendBtn.innerHTML = '<span class="btn-spinner"></span> Sending notification…';

//     } catch (err) {
//       console.error('Cloudinary upload failed:', err);
//       sendBtn.disabled = false;
//       sendBtn.innerHTML = 'Send My CV';
//       showResumeError(
//         `Upload failed: ${err.message}. Please email your CV directly to careers@tarantaconsultancy.com`
//       );
//       return;
//     }

//     /* ─── STEP 2: Email notification via Web3Forms ─── */
//     try {
//       const w3f = new FormData();
//       w3f.append('access_key', WEB3FORMS_ACCESS_KEY);
//       w3f.append('subject',    `New CV — ${name} — Taranta Consultancy`);
//       w3f.append('from_name',  'Taranta Consultancy Careers');
//       w3f.append('replyto',    email);

//       /* These populate the email body */
//       w3f.append('Applicant Name',  name);
//       w3f.append('Applicant Email', email);
//       w3f.append('File Name',       selectedFile.name);
//       w3f.append('File Size',       formatBytes(selectedFile.size));
//       /* View link  → Google Docs viewer (works on ALL browsers, no auth needed) */
//       /* Direct link → the raw Cloudinary URL (works in Safari, downloads in others) */
//       const viewURL = `https://docs.google.com/viewer?url=${encodeURIComponent(resumeURL)}&embedded=false`;
//       w3f.append('View Resume (all browsers)', viewURL);
//       w3f.append('Direct Link',               resumeURL);
//       w3f.append('Submitted At',
//         new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }));

//       /* Timeout after 12 seconds so the button never hangs forever */
//       const controller = new AbortController();
//       const timeout = setTimeout(() => controller.abort(), 12000);

//       const nres = await fetch('https://api.web3forms.com/submit', {
//         method: 'POST',
//         body  : w3f,
//         signal: controller.signal,
//       });
//       clearTimeout(timeout);
//       const ndata = await nres.json();

//       if (!nres.ok || !ndata.success) {
//         throw new Error(ndata.message || `HTTP ${nres.status}`);
//       }

//       /* ── Full success ── */
//       progressBar.style.width      = '100%';
//       progressBar.style.background = 'var(--gold, #D4A855)';
//       statusText.textContent       = '✓ Submitted!';
//       successEl.textContent        = '✓ Your CV has been submitted! We\'ll be in touch soon.';
//       successEl.style.display      = 'block';
//       successEl.classList.add('form-success-anim');
//       sendBtn.style.display        = 'none';

//       resumeNameEl.value  = '';
//       resumeEmailEl.value = '';
//       selectedFile        = null;
//       fileInput.value     = '';

//       setTimeout(() => {
//         statusWrap.style.display = 'none';
//         statusWrap.classList.remove('resume-status-anim');
//       }, 7000);

//     } catch (err) {
//       /* File uploaded to Cloudinary but email notification failed */
//       console.error('Web3Forms notification failed:', err);
//       progressBar.style.width = '100%';
//       statusText.textContent  = '✓ Resume uploaded!';

//       const isTimeout = err.name === 'AbortError';
//       successEl.textContent = isTimeout
//         ? '✓ Your resume was uploaded! The email notification timed out — ' +
//           'please also email careers@tarantaconsultancy.com to confirm.'
//         : '✓ Your resume was uploaded! However the email notification had an issue. ' +
//           'Please also email careers@tarantaconsultancy.com to confirm your application.';

//       successEl.style.display = 'block';
//       sendBtn.style.display   = 'none';

//       /* Re-enable button so user can retry if needed */
//       sendBtn.disabled  = false;
//       sendBtn.innerHTML = 'Send My CV';
//     }
//   });

//   function showResumeError(msg) {
//     errorEl.textContent = msg;
//     errorEl.style.display = 'block';
//     errorEl.classList.add('form-error-shake');
//     setTimeout(() => errorEl.classList.remove('form-error-shake'), 500);
//   }
// }

// /* ── Boot ── */
// document.addEventListener('DOMContentLoaded', () => {
//   const s = document.createElement('script');
//   s.src = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js';
//   s.onload = () => {
//     emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
//     initResumeUpload();
//   };
//   s.onerror = () => {
//     console.warn('EmailJS SDK failed to load.');
//     initResumeUpload();
//   };
//   document.head.appendChild(s);
// });
/* ══════════════════════════════════════════════════════════════
   contact.js — Taranta Consultancy  (FINAL v3)
   ──────────────────────────────────────────────────────────────
   APPROACH: EmailJS (contact form — unchanged)
   ══════════════════════════════════════════════════════════════ */

/* ── EmailJS (contact form — unchanged) ── */
const EMAILJS_SERVICE_ID  = 'service_5leda43';
const EMAILJS_TEMPLATE_ID = 'template_axr83jo';
const EMAILJS_PUBLIC_KEY  = '4WH5M14sIPlTfJutJ';

/* ════════════════════════════════════════════════
   CONTACT FORM SUBMIT  (EmailJS — unchanged)
   ════════════════════════════════════════════════ */
function handleSubmit(btn) {
  const nameEl    = document.getElementById('contact-name');
  const emailEl   = document.getElementById('contact-email');
  const phoneEl   = document.getElementById('contact-phone');
  const typeEl    = document.getElementById('contact-type');
  const msgEl     = document.getElementById('contact-message');
  const successEl = document.getElementById('form-success');
  const errorEl   = document.getElementById('form-error');

  const missing = [];
  if (!nameEl.value.trim())  missing.push('Full Name');
  if (!emailEl.value.trim()) missing.push('Email Address');
  if (!typeEl.value)         missing.push('Inquiry Type');
  if (!msgEl.value.trim())   missing.push('Message');

  if (missing.length) {
    showFormError(errorEl, `Please fill in: ${missing.join(', ')}`);
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEl.value.trim())) {
    showFormError(errorEl, 'Please enter a valid email address.');
    return;
  }

  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span> Sending…';
  hideEl(errorEl);

  const params = {
    from_name   : nameEl.value.trim(),
    from_email  : emailEl.value.trim(),
    phone       : phoneEl.value.trim() || 'Not provided',
    inquiry_type: typeEl.value,
    message     : msgEl.value.trim(),
    to_email    : 'careers@tarantaconsultancy.com'
  };

  emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, params, EMAILJS_PUBLIC_KEY)
    .then(() => {
      btn.style.display = 'none';
      successEl.style.display = 'block';
      successEl.classList.add('form-success-anim');
      [nameEl, emailEl, phoneEl, msgEl].forEach(el => el.value = '');
      typeEl.selectedIndex = 0;
    })
    .catch(err => {
      console.error('EmailJS error:', err);
      btn.disabled = false;
      btn.innerHTML = 'Send Message';
      showFormError(errorEl, 'Something went wrong. Please email us directly at careers@tarantaconsultancy.com');
    });
}

function showFormError(el, msg) {
  el.textContent = msg;
  el.style.display = 'block';
  el.classList.add('form-error-shake');
  setTimeout(() => el.classList.remove('form-error-shake'), 500);
}

function hideEl(el) {
  el.style.display = 'none';
}

/* ── Boot ── */
document.addEventListener('DOMContentLoaded', () => {
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js';
  s.onload = () => {
    emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
  };
  s.onerror = () => {
    console.warn('EmailJS SDK failed to load.');
  };
  document.head.appendChild(s);
});