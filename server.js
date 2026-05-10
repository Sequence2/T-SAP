require('dotenv').config();
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const mysql = require('mysql2/promise');
const MySQLStore = require('express-mysql-session')(session);

const app = express();
app.set('trust proxy', 1);


const dbConfig = {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME
};

const db = mysql.createPool(dbConfig);
const sessionStore = new MySQLStore(dbConfig);

app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: sessionStore,
  cookie: { secure: true, httpOnly: true, maxAge: 86400000, sameSite: 'lax', domain: 'trafficsignalsim.com' }
}));

app.use(passport.initialize());
app.use(passport.session());

passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: 'https://trafficsignalsim.com/auth/google/callback'
}, async (accessToken, refreshToken, profile, done) => {
  try {
    const email = profile.emails[0].value;
    const google_id = profile.id;
    const name = profile.displayName;
    const [existing] = await db.query('SELECT * FROM users WHERE google_id = ?', [google_id]);
    let user_id;
    if (existing.length === 0) {
      const [result] = await db.query('INSERT INTO users (email, google_id, name) VALUES (?, ?, ?)', [email, google_id, name]);
      user_id = result.insertId;
    } else {
      user_id = existing[0].id;
    }
    return done(null, { id: user_id, email, name });
  } catch (err) {
    return done(err);
  }
}));

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

function requireLogin(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.redirect('/login');
}

app.get('/login', (req, res) => {
  res.send(`<!DOCTYPE html><html><head><title>T-SAP Login</title>
  <style>body{font-family:Arial,sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#1a1a2e;}
  .box{background:white;padding:40px;border-radius:12px;text-align:center;}
  h1{color:#333;}p{color:#666;margin-bottom:30px;}
  .btn{background:#4285F4;color:white;padding:12px 30px;border:none;border-radius:6px;font-size:16px;text-decoration:none;display:inline-block;}
  .links{margin-top:20px;font-size:12px;}.links a{color:#999;margin:0 8px;text-decoration:none;}</style></head>
  <body><div class="box"><h1>Brooklyn Traffic | T-SAP</h1>
  <p>Please sign in to access the traffic simulation</p>
  <a href="/auth/google" class="btn">Sign in with Google</a>
  <div class="links"><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Service</a></div>
  </div></body></html>`);
});


app.get('/home', (req, res) => {
  const loggedIn = req.isAuthenticated();
  const btn = loggedIn
    ? '<a href="/dashboard" class="btn">Go to Dashboard</a>'
    : '<a href="/auth/google" class="btn">Sign in with Google</a>';
  res.send([
    '<!DOCTYPE html><html lang="en"><head>',
    '<meta charset="UTF-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1.0">',
    '<link rel="stylesheet" href="/mobile.css">',
    '<title>T-SAP</title><style>',
    '*{margin:0;padding:0;box-sizing:border-box}',
    'body{font-family:Arial,sans-serif;color:#111;background:#fff;}',
    'nav{display:flex;justify-content:space-between;align-items:center;padding:20px 60px;border-bottom:1px solid #eee;position:sticky;top:0;background:#fff;z-index:100;}',
    '.nav-brand{font-size:20px;font-weight:700;color:#111;text-decoration:none;}',
    '.nav-links{display:flex;gap:30px;list-style:none;align-items:center;flex-wrap:wrap;}',
    '.nav-links a{text-decoration:none;color:#333;font-size:15px;}',
    '.nav-links a.active{border-bottom:2px solid #111;padding-bottom:2px;}',
    '.hero{display:flex;align-items:center;justify-content:space-between;padding:80px 60px;gap:60px;}',
    '.hero-text{max-width:520px;}',
    '.hero-text h1{font-size:40px;font-weight:800;margin-bottom:20px;line-height:1.2;}',
    '.hero-text p{font-size:15px;color:#555;line-height:1.8;margin-bottom:32px;}',
    '.hero-img{flex:1;}',
    '.hero-img img{width:100%;border-radius:12px;max-height:420px;object-fit:cover;}',
    '.btn{display:inline-block;background:#2563eb;color:#fff;padding:13px 30px;border-radius:8px;text-decoration:none;font-size:15px;font-weight:600;}',
    'footer{background:#111;color:#fff;padding:40px 60px;}',
    '.footer-inner{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:20px;}',
    '.footer-copy{font-size:13px;color:#999;text-align:center;margin-top:20px;}',
    '.btn-contact{background:#111;color:#fff;border:1px solid #fff;padding:10px 24px;border-radius:30px;text-decoration:none;font-size:14px;}',
    '</style></head><body>',
    '<nav><a href="/home" class="nav-brand">T-SAP</a>',
    '<ul class="nav-links">',
    '<li><a href="/home" class="active">Home</a></li>',
    '<li><a href="/dashboard">Dashboard</a></li>',
    '<li><a href="/brooklyn-traffic">Brooklyn Traffic</a></li>',
    '</ul></nav>',
    '<div class="hero">',
    '<div class="hero-text">',
    '<h1>About T-SAP</h1>',
    '<p>The Traffic Signal Simulator Access Portal (T-SAP) is a secure authenticated gateway to Brooklyn traffic signal simulation. T-SAP replaces vulnerable legacy password systems with Google OAuth 2.0, eliminating the Single Point of Failure associated with storing credentials in plaintext. This platform serves as a critical tool for the New York State Department of Movement, providing secure access to realistic intersection simulation, signal phase control, and urban traffic flow analysis.</p>',
    '<div style="margin-top:40px;width:100%;">',
    '<h2 style="font-size:22px;font-weight:700;margin-bottom:16px;color:#1F4E79;">&#127973; Executive Summary Presentation</h2>',
    '<div style="position:relative;width:100%;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;box-shadow:0 4px 24px rgba(0,0,0,0.15);">',
    '<iframe src="https://www.youtube.com/embed/GXucjUBRLHk" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="position:absolute;top:0;left:0;width:100%;height:100%;border-radius:12px;"></iframe>',
    '</div>',
    '</div>',
    '<div style="margin-top:16px;display:flex;gap:12px;flex-wrap:wrap;">',
    btn,
    '<a href="/TSAP_Presentation.ppsx" download style="display:inline-block;background:#1F4E79;color:#fff;padding:13px 30px;border-radius:8px;text-decoration:none;font-size:15px;font-weight:600;">&#127973; Download Presentation</a>',
    '<a href="/T-SAP_Capstone.docx" download style="display:inline-block;background:#375623;color:#fff;padding:13px 30px;border-radius:8px;text-decoration:none;font-size:15px;font-weight:600;">&#128196; Download Capstone Document</a>',
    '</div>',
    '</div>',
    '<div class="hero-img"><img src="https://images.unsplash.com/photo-1551703599-6b3e8379aa8c?w=800&q=80" alt="T-SAP" /></div>',
    '</div>',
    '<footer><div class="footer-inner">',
    '<div style="display:flex;gap:24px;">',
    '<a href="https://www.instagram.com/sequence2/" target="_blank" style="color:#ccc;text-decoration:none;font-size:14px;">Instagram</a>',
    '<a href="https://www.linkedin.com/in/deshaun-r-1a813b16/" target="_blank" style="color:#ccc;text-decoration:none;font-size:14px;">LinkedIn</a>',
    '<a href="https://www.facebook.com/" target="_blank" style="color:#ccc;text-decoration:none;font-size:14px;">Facebook</a>',
    '</div>',
    '<div style="display:flex;gap:20px;">',
    '<a href="/privacy" style="color:#ccc;text-decoration:none;font-size:13px;">Terms of Service</a>',
    '<a href="https://docs.google.com/document/d/1mLurB8z2F8Qh6wmYA5omxrhTGsjuUDyh/edit?usp=sharing&ouid=103445015114728118553&rtpof=true&sd=true" target="_blank" style="color:#ccc;text-decoration:none;font-size:13px;">Privacy Policy</a>',
    '</div>',
    '<a href="/contact" class="btn-contact">Contact us</a>',
    '</div>',
    '<p class="footer-copy">© 2026 T-SAP. All Rights Reserved.</p>',
    '</footer></body></html>'
  ].join(''));
});

app.get('/', (req, res) => {
  if (req.isAuthenticated()) res.redirect('/brooklyn-traffic');
  else res.redirect('/login');
});

app.get('/brooklyn-traffic', requireLogin, (req, res) => {
  res.sendFile('/var/www/html/brooklyn-traffic.html', {headers: {'Content-Type': 'text/html'}});
});

app.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

app.get('/auth/google/callback',
  passport.authenticate('google', { failureRedirect: '/login' }),
  async (req, res) => {
    try {
      await db.query('INSERT INTO user_logins (user_id, email, ip_address, user_agent, status) VALUES (?, ?, ?, ?, ?)',
        [req.user.id, req.user.email, req.ip, req.headers['user-agent'], 'success']);
    } catch (err) {
      console.error('Login tracking error:', err);
    }
    res.redirect('/brooklyn-traffic');
  }
);


app.get('/contact', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0"><link rel="stylesheet" href="/mobile.css">
<title>Contact | T-SAP</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:Arial,sans-serif;color:#111;background:#fff;}
@media(max-width:768px){
  nav{padding:14px 20px;}
  .nav-links{gap:16px;}
  .nav-links a{font-size:13px;}
  .hero{flex-direction:column;padding:40px 20px;gap:30px;}
  .hero-text h1{font-size:26px;}
  .hero-text h2{font-size:26px;}
  .hero-text p{font-size:14px;}
  .hero-img{width:100%;}
  .hero-img img{max-height:260px;width:100%;object-fit:cover;}
  .btn{padding:12px 20px;font-size:14px;width:100%;text-align:center;display:block;}
  .section{padding:40px 20px;}
  .section-center{padding:40px 20px;}
  .two-col{flex-direction:column;gap:30px;}
  .two-col.reverse{flex-direction:column;}
  .two-col img{width:100%;max-height:220px;object-fit:cover;}
  .features{grid-template-columns:1fr;padding:40px 20px;gap:16px;}
  .services-grid{grid-template-columns:1fr;gap:16px;}
  .cards{flex-direction:column;}
  .card{min-width:unset;}
  .content{padding:30px 20px;}
  h2{font-size:24px;}
  .section-title{font-size:24px;}
  table{font-size:12px;}
  th,td{padding:8px;}
  footer{padding:30px 20px;}
  .footer-inner{flex-direction:column;gap:16px;text-align:center;}
  .form-wrap{padding:0 16px;margin:40px auto;}
  .nav-brand{font-size:17px;}
}
@media(max-width:480px){
  .nav-links{gap:10px;}
  .nav-links a{font-size:12px;}
  .hero-text h1{font-size:22px;}
  .hero-text h2{font-size:22px;}
  .card-num{font-size:28px;}
}

nav{display:flex;justify-content:space-between;align-items:center;padding:20px 60px;border-bottom:1px solid #eee;position:sticky;top:0;background:#fff;z-index:100;}
.nav-brand{font-size:20px;font-weight:700;color:#111;text-decoration:none;}
.nav-links{display:flex;gap:30px;list-style:none;align-items:center;flex-wrap:wrap;}
.nav-links a{text-decoration:none;color:#333;font-size:15px;}
.nav-links a:hover{color:#000;}
.form-wrap{max-width:600px;margin:80px auto;padding:0 20px;}
h1{font-size:32px;font-weight:800;margin-bottom:8px;}
.sub{font-size:15px;color:#666;margin-bottom:40px;}
.form-group{margin-bottom:20px;}
label{display:block;font-size:14px;font-weight:600;margin-bottom:6px;color:#333;}
input,textarea{width:100%;padding:12px 14px;border:1px solid #ddd;border-radius:8px;font-size:15px;font-family:Arial,sans-serif;outline:none;}
input:focus,textarea:focus{border-color:#2563eb;}
textarea{height:150px;resize:vertical;}
.btn{display:inline-block;background:#2563eb;color:#fff;padding:13px 36px;border-radius:8px;font-size:15px;font-weight:600;border:none;cursor:pointer;width:100%;}
.btn:hover{background:#1d4ed8;}
.success{background:#f0fdf4;border:1px solid #86efac;color:#166534;padding:16px;border-radius:8px;margin-bottom:24px;font-size:14px;}
footer{background:#111;color:#fff;padding:40px 60px;margin-top:80px;}
.footer-inner{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:20px;}
.footer-copy{font-size:13px;color:#999;text-align:center;margin-top:20px;}
.btn-contact{background:#111;color:#fff;border:1px solid #fff;padding:10px 24px;border-radius:30px;text-decoration:none;font-size:14px;}
</style>
</head>
<body>
<nav>
  <a href="/home" class="nav-brand">T-SAP</a>
  <ul class="nav-links">
    <li><a href="/home">Home</a></li>
    <li><a href="/dashboard">Dashboard</a></li>
    <li><a href="/brooklyn-traffic">Brooklyn Traffic</a></li>
  </ul>
</nav>
<div class="form-wrap">
  <h1>Contact Us</h1>
  <p class="sub">Have a question about T-SAP? Send us a message and we will get back to you.</p>
  <form action="/contact" method="POST">
    <div class="form-group">
      <label>Your Name</label>
      <input type="text" name="name" placeholder="John Smith" required />
    </div>
    <div class="form-group">
      <label>Your Email</label>
      <input type="email" name="email" placeholder="john@example.com" required />
    </div>
    <div class="form-group">
      <label>Subject</label>
      <input type="text" name="subject" placeholder="Question about T-SAP" required />
    </div>
    <div class="form-group">
      <label>Message</label>
      <textarea name="message" placeholder="Write your message here..." required></textarea>
    </div>
    <button type="submit" class="btn">Send Message</button>
  </form>
</div>
<footer>
  <div class="footer-inner">
    <div style="display:flex;gap:24px;">
      <a href="https://www.instagram.com/sequence2/" target="_blank" style="color:#ccc;text-decoration:none;font-size:14px;">Instagram</a>
      <a href="https://www.linkedin.com/in/deshaun-r-1a813b16/" target="_blank" style="color:#ccc;text-decoration:none;font-size:14px;">LinkedIn</a>
      <a href="https://www.facebook.com/" target="_blank" style="color:#ccc;text-decoration:none;font-size:14px;">Facebook</a>
    </div>
    <div style="display:flex;gap:20px;">
      <a href="https://docs.google.com/document/d/1mLurB8z2F8Qh6wmYA5omxrhTGsjuUDyh/edit?usp=sharing" target="_blank" style="color:#ccc;text-decoration:none;font-size:13px;">Terms of Service</a>
      <a href="https://docs.google.com/document/d/13acpjMNeYODdsfWYrtFOwSMZVRbXlwfn/edit?usp=sharing" target="_blank" style="color:#ccc;text-decoration:none;font-size:13px;">Privacy Policy</a>
    </div>
    <a href="/contact" class="btn-contact">Contact us</a>
  </div>
  <p class="footer-copy">© 2026 T-SAP. All Rights Reserved.</p>
</footer>
</body>
</html>`);
});

app.post('/contact', express.urlencoded({extended:true}), (req, res) => {
  const {name, email, subject, message} = req.body;
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Contact | T-SAP</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:Arial,sans-serif;color:#111;background:#fff;}
@media(max-width:768px){
  nav{padding:14px 20px;}
  .nav-links{gap:16px;}
  .nav-links a{font-size:13px;}
  .hero{flex-direction:column;padding:40px 20px;gap:30px;}
  .hero-text h1{font-size:26px;}
  .hero-text h2{font-size:26px;}
  .hero-text p{font-size:14px;}
  .hero-img{width:100%;}
  .hero-img img{max-height:260px;width:100%;object-fit:cover;}
  .btn{padding:12px 20px;font-size:14px;width:100%;text-align:center;display:block;}
  .section{padding:40px 20px;}
  .section-center{padding:40px 20px;}
  .two-col{flex-direction:column;gap:30px;}
  .two-col.reverse{flex-direction:column;}
  .two-col img{width:100%;max-height:220px;object-fit:cover;}
  .features{grid-template-columns:1fr;padding:40px 20px;gap:16px;}
  .services-grid{grid-template-columns:1fr;gap:16px;}
  .cards{flex-direction:column;}
  .card{min-width:unset;}
  .content{padding:30px 20px;}
  h2{font-size:24px;}
  .section-title{font-size:24px;}
  table{font-size:12px;}
  th,td{padding:8px;}
  footer{padding:30px 20px;}
  .footer-inner{flex-direction:column;gap:16px;text-align:center;}
  .form-wrap{padding:0 16px;margin:40px auto;}
  .nav-brand{font-size:17px;}
}
@media(max-width:480px){
  .nav-links{gap:10px;}
  .nav-links a{font-size:12px;}
  .hero-text h1{font-size:22px;}
  .hero-text h2{font-size:22px;}
  .card-num{font-size:28px;}
}

nav{display:flex;justify-content:space-between;align-items:center;padding:20px 60px;border-bottom:1px solid #eee;}
.nav-brand{font-size:20px;font-weight:700;color:#111;text-decoration:none;}
.nav-links{display:flex;gap:30px;list-style:none;align-items:center;flex-wrap:wrap;}
.nav-links a{text-decoration:none;color:#333;font-size:15px;}
.form-wrap{max-width:600px;margin:80px auto;padding:0 20px;text-align:center;}
h1{font-size:32px;font-weight:800;margin-bottom:16px;}
p{font-size:15px;color:#555;margin-bottom:32px;}
.btn{display:inline-block;background:#2563eb;color:#fff;padding:13px 36px;border-radius:8px;text-decoration:none;font-size:15px;font-weight:600;}
.check{font-size:60px;margin-bottom:20px;}
</style>
</head>
<body>
<nav>
  <a href="/home" class="nav-brand">T-SAP</a>
  <ul class="nav-links">
    <li><a href="/home">Home</a></li>
    <li><a href="/dashboard">Dashboard</a></li>
    <li><a href="/brooklyn-traffic">Brooklyn Traffic</a></li>
  </ul>
</nav>
<div class="form-wrap">
  <div class="check">&#10003;</div>
  <h1>Message Sent!</h1>
  <p>Thank you <strong>${name}</strong>! Your message has been received. We will get back to you at <strong>${email}</strong> as soon as possible.</p>
  <a href="/home" class="btn">Back to Home</a>
</div>
</body>
</html>`);
});

app.get('/logout', (req, res) => { req.logout(() => res.redirect('/login')); });

app.get('/privacy', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Privacy Policy | T-SAP</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:Arial,sans-serif;color:#111;background:#fff;line-height:1.7;}
nav{display:flex;justify-content:space-between;align-items:center;padding:20px 60px;border-bottom:1px solid #eee;background:#fff;}
.nav-brand{font-size:20px;font-weight:700;color:#111;text-decoration:none;}
.nav-links{display:flex;gap:30px;list-style:none;}
.nav-links a{text-decoration:none;color:#333;font-size:15px;}
.content{max-width:800px;margin:60px auto;padding:0 30px;}
h1{font-size:32px;font-weight:800;margin-bottom:8px;color:#1F4E79;}
.updated{font-size:13px;color:#888;margin-bottom:40px;}
h2{font-size:18px;font-weight:700;margin:32px 0 10px;color:#2E75B6;}
p{font-size:15px;color:#444;margin-bottom:14px;}
ul{margin:10px 0 14px 24px;}
ul li{font-size:15px;color:#444;margin-bottom:6px;}
footer{background:#111;color:#fff;padding:30px 60px;margin-top:60px;text-align:center;}
footer a{color:#ccc;text-decoration:none;font-size:13px;margin:0 10px;}
.footer-copy{font-size:13px;color:#999;margin-top:10px;}
</style>
</head>
<body>
<nav>
  <a href="/home" class="nav-brand">T-SAP</a>
  <ul class="nav-links">
    <li><a href="/home">Home</a></li>
    <li><a href="/dashboard">Dashboard</a></li>
    <li><a href="/brooklyn-traffic">Brooklyn Traffic</a></li>
  </ul>
</nav>
<div class="content">
  <h1>Privacy Policy</h1>
  <p class="updated">Last Updated: Friday, April 10, 2026</p>
  <p>This Privacy Policy describes how T-SAP DeShaun Riddick collects, uses, and shares information when you use our T-SAP application.</p>
  <h2>1. Information We Collect</h2>
  <p>When you log in using your Google account, we collect your name, email address, and profile picture. We also collect your IP address and login timestamp for security purposes. We do not collect passwords.</p>
  <h2>2. How We Use Your Information</h2>
  <ul>
    <li>To provide and maintain access to T-SAP.</li>
    <li>To log authentication events for security and audit purposes.</li>
    <li>To prevent fraud and ensure the integrity of the application.</li>
  </ul>
  <h2>3. How We Share Your Information</h2>
  <p>We do not sell your personal data to third parties. We may share your information with service providers who assist in operating the application, or if required by law.</p>
  <h2>4. Your Rights</h2>
  <p>You may request access to, correction of, or deletion of your personal information by contacting us at d.sequence2@gmail.com.</p>
  <h2>5. Data Retention</h2>
  <p>We retain your information only as long as necessary to fulfill the purposes described in this policy.</p>
  <h2>6. Security</h2>
  <p>We use HTTPS encryption, secure cookies, and database-backed session management to protect your information.</p>
  <h2>7. Children Privacy</h2>
  <p>T-SAP is not intended for children under 13. We do not knowingly collect data from children under 13.</p>
  <h2>8. Changes to This Policy</h2>
  <p>We may update this Privacy Policy at any time. Changes are effective when posted on this page.</p>
  <h2>9. Contact Us</h2>
  <p><strong>Email:</strong> d.sequence2@gmail.com</p>
</div>
<footer>
  <div>
    <a href="https://www.instagram.com/sequence2/" target="_blank">Instagram</a>
    <a href="https://www.linkedin.com/in/deshaun-r-1a813b16/" target="_blank">LinkedIn</a>
    <a href="https://www.facebook.com/" target="_blank">Facebook</a>
  </div>
  <p class="footer-copy">© 2026 T-SAP. All Rights Reserved.</p>
</footer>
</body>
</html>`);
});

app.get('/terms', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Terms of Service | T-SAP</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:Arial,sans-serif;color:#111;background:#fff;line-height:1.7;}
nav{display:flex;justify-content:space-between;align-items:center;padding:20px 60px;border-bottom:1px solid #eee;position:sticky;top:0;background:#fff;z-index:100;}
.nav-brand{font-size:20px;font-weight:700;color:#111;text-decoration:none;}
.nav-links{display:flex;gap:30px;list-style:none;}
.nav-links a{text-decoration:none;color:#333;font-size:15px;}
.content{max-width:800px;margin:60px auto;padding:0 30px;}
h1{font-size:32px;font-weight:800;margin-bottom:8px;color:#1F4E79;}
.updated{font-size:13px;color:#888;margin-bottom:40px;}
h2{font-size:18px;font-weight:700;margin:32px 0 10px;color:#2E75B6;}
p{font-size:15px;color:#444;margin-bottom:14px;}
ul{margin:10px 0 14px 24px;}
ul li{font-size:15px;color:#444;margin-bottom:6px;}
footer{background:#111;color:#fff;padding:30px 60px;margin-top:60px;text-align:center;}
footer a{color:#ccc;text-decoration:none;font-size:13px;margin:0 10px;}
.footer-copy{font-size:13px;color:#999;margin-top:10px;}
</style>
</head>
<body>
<nav>
  <a href="/home" class="nav-brand">T-SAP</a>
  <ul class="nav-links">
    <li><a href="/home">Home</a></li>
    <li><a href="/dashboard">Dashboard</a></li>
    <li><a href="/brooklyn-traffic">Brooklyn Traffic</a></li>
  </ul>
</nav>
<div class="content">
  <h1>Terms of Service</h1>
  <p class="updated">Effective Date: Friday, April 10, 2026</p>
  <p>Welcome to T-SAP — the Traffic Signal Access Portal. By accessing or using our application at trafficsignalsim.com, you agree to be bound by these Terms of Service. Please read them carefully.</p>

  <h2>1. Acceptance of Terms</h2>
  <p>By using T-SAP you confirm that you are at least 13 years of age and agree to comply with these Terms of Service. If you do not agree to these terms, please do not use the application.</p>

  <h2>2. Use of the Application</h2>
  <p>T-SAP is provided for educational and simulation purposes only. You agree to use T-SAP solely for lawful purposes and in accordance with these Terms. You agree not to:</p>
  <ul>
    <li>Use T-SAP in any way that violates any applicable local, state, national, or international law or regulation.</li>
    <li>Attempt to gain unauthorized access to any part of the application or its related systems.</li>
    <li>Use the application to transmit any unsolicited or unauthorized advertising or promotional material.</li>
    <li>Attempt to interfere with the proper functioning of the application.</li>
  </ul>

  <h2>3. Google Authentication</h2>
  <p>T-SAP uses Google OAuth 2.0 for authentication. By signing in with Google, you authorize T-SAP to access your basic profile information including your name, email address, and profile picture as permitted by your Google account settings. We do not store your Google password.</p>

  <h2>4. Intellectual Property</h2>
  <p>The T-SAP application, including its Brooklyn Traffic Intersection Simulator, music, design, and all content, is the property of DeShaun Riddick. You may not copy, reproduce, distribute, or create derivative works without express written permission.</p>

  <h2>5. Disclaimer of Warranties</h2>
  <p>T-SAP is provided on an "as is" and "as available" basis without warranties of any kind, either express or implied. We do not warrant that the application will be uninterrupted, error-free, or free of viruses or other harmful components.</p>

  <h2>6. Limitation of Liability</h2>
  <p>To the fullest extent permitted by applicable law, DeShaun Riddick shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising out of your use of or inability to use T-SAP.</p>

  <h2>7. Termination</h2>
  <p>We reserve the right to terminate or suspend your access to T-SAP at any time, without notice, for conduct that we believe violates these Terms of Service or is harmful to other users, us, or third parties.</p>

  <h2>8. Changes to Terms</h2>
  <p>We may update these Terms of Service from time to time. We will notify you of any changes by posting the new Terms on this page and updating the effective date. Your continued use of T-SAP after any changes constitutes your acceptance of the new Terms.</p>

  <h2>9. Contact Us</h2>
  <p>If you have any questions about these Terms of Service, please contact us:</p>
  <p><strong>By email:</strong> d.sequence2@gmail.com</p>
</div>
<footer>
  <div>
    <a href="https://www.instagram.com/sequence2/" target="_blank">Instagram</a>
    <a href="https://www.linkedin.com/in/deshaun-r-1a813b16/" target="_blank">LinkedIn</a>
    <a href="https://www.facebook.com/" target="_blank">Facebook</a>
  </div>
  <p class="footer-copy">© 2026 T-SAP. All Rights Reserved.</p>
</footer>
</body>
</html>`);
});



app.get('/dashboard', requireLogin, (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0"><link rel="stylesheet" href="/mobile.css">
<title>Dashboard | T-SAP</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:Arial,sans-serif;color:#111;background:#fff;}
@media(max-width:768px){
  nav{padding:14px 20px;}
  .nav-links{gap:16px;}
  .nav-links a{font-size:13px;}
  .hero{flex-direction:column;padding:40px 20px;gap:30px;}
  .hero-text h1{font-size:26px;}
  .hero-text h2{font-size:26px;}
  .hero-text p{font-size:14px;}
  .hero-img{width:100%;}
  .hero-img img{max-height:260px;width:100%;object-fit:cover;}
  .btn{padding:12px 20px;font-size:14px;width:100%;text-align:center;display:block;}
  .section{padding:40px 20px;}
  .section-center{padding:40px 20px;}
  .two-col{flex-direction:column;gap:30px;}
  .two-col.reverse{flex-direction:column;}
  .two-col img{width:100%;max-height:220px;object-fit:cover;}
  .features{grid-template-columns:1fr;padding:40px 20px;gap:16px;}
  .services-grid{grid-template-columns:1fr;gap:16px;}
  .cards{flex-direction:column;}
  .card{min-width:unset;}
  .content{padding:30px 20px;}
  h2{font-size:24px;}
  .section-title{font-size:24px;}
  table{font-size:12px;}
  th,td{padding:8px;}
  footer{padding:30px 20px;}
  .footer-inner{flex-direction:column;gap:16px;text-align:center;}
  .form-wrap{padding:0 16px;margin:40px auto;}
  .nav-brand{font-size:17px;}
}
@media(max-width:480px){
  .nav-links{gap:10px;}
  .nav-links a{font-size:12px;}
  .hero-text h1{font-size:22px;}
  .hero-text h2{font-size:22px;}
  .card-num{font-size:28px;}
}

nav{display:flex;justify-content:space-between;align-items:center;padding:20px 60px;border-bottom:1px solid #eee;position:sticky;top:0;background:#fff;z-index:100;}
.nav-brand{font-size:20px;font-weight:700;color:#111;text-decoration:none;}
.nav-links{display:flex;gap:30px;list-style:none;align-items:center;flex-wrap:wrap;}
.nav-links a{text-decoration:none;color:#333;font-size:15px;}
.nav-links a:hover{color:#000;}
.nav-links a.active{border-bottom:2px solid #111;padding-bottom:2px;}
.nav-links a.logout{color:#dc2626;}

.hero{background:#e8f0fe;padding:80px 60px;text-align:center;}
.hero h1{font-size:42px;font-weight:800;margin-bottom:16px;}
.hero p{font-size:16px;color:#444;max-width:700px;margin:0 auto 32px;}
.btn-launch{display:inline-block;background:#2563eb;color:#fff;padding:14px 36px;border-radius:8px;text-decoration:none;font-size:16px;font-weight:600;}
.btn-launch:hover{background:#1d4ed8;}

.section{padding:80px 60px;}
.section.light{background:#f0f6ff;}
.section-title{font-size:36px;font-weight:800;margin-bottom:12px;}
.section-sub{font-size:15px;color:#666;margin-bottom:50px;}
.two-col{display:flex;gap:60px;align-items:center;}
.two-col.reverse{flex-direction:row-reverse;}
.two-col img{width:48%;border-radius:12px;object-fit:cover;max-height:400px;}
.two-col-text{flex:1;}
.two-col-text h3{font-size:22px;font-weight:700;margin-bottom:14px;}
.two-col-text p{font-size:15px;color:#555;line-height:1.8;}

.services-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:40px;}
.service-card{background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:28px;}
.service-card h4{font-size:17px;font-weight:700;margin-bottom:10px;}
.service-card p{font-size:14px;color:#666;line-height:1.7;}

.center{text-align:center;}
.section-center{padding:80px 60px;text-align:center;}

footer{background:#111;color:#fff;padding:40px 60px;}
.footer-inner{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:20px;}
.footer-social{display:flex;gap:20px;font-size:22px;}
.footer-links{display:flex;gap:20px;}
.footer-links a{color:#ccc;text-decoration:none;font-size:13px;}
.footer-copy{font-size:13px;color:#999;text-align:center;margin-top:20px;}
.btn-contact{background:#111;color:#fff;border:1px solid #fff;padding:10px 24px;border-radius:30px;text-decoration:none;font-size:14px;}
.btn-contact:hover{background:#333;}
</style>
</head>
<body>

<nav>
  <a href="/home" class="nav-brand">T-SAP</a>
  <ul class="nav-links">
    <li><a href="/home">Home</a></li>
    <li><a href="/dashboard" class="active">Dashboard</a></li>
    <li><a href="/brooklyn-traffic">Brooklyn Traffic</a></li>
    <li><a href="/logout" class="logout">Logout</a></li>
  </ul>
</nav>

<div class="hero">
  <h1>Dashboard</h1>
  <p>Welcome back, ${req.user.name || req.user.email}. The Traffic Signal Access Portal (T-SAP) provides secure, authenticated access to Brooklyn's traffic signal simulation system. This dashboard serves as your central hub for managing simulations, monitoring system status, and accessing all T-SAP tools.</p>
  <a href="/brooklyn-traffic" class="btn-launch">&#9654;&nbsp; Launch Brooklyn Traffic Simulator</a>
</div>

<div class="section light">
  <div class="center">
    <h2 class="section-title">Our Services</h2>
    <p class="section-sub">Secure access and detailed traffic signal simulation tools.</p>
  </div>
  <div class="two-col">
    <img src="https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=800&q=80" alt="Dashboard Tools" />
    <div class="two-col-text">
      <h3>Dashboard Tools</h3>
      <p>Manage settings and monitor system status quickly. T-SAP provides a comprehensive suite of dashboard tools designed to give administrators and authorized users full visibility into the traffic signal simulation environment. From real-time signal phase monitoring to user authentication logs, every aspect of the system is accessible from this central control panel.</p>
      <br/>
      <h3 style="margin-top:24px;">Secure Login</h3>
      <p>OAuth protocols protect your access seamlessly. T-SAP leverages Google OAuth 2.0 and OpenID Connect to eliminate the vulnerabilities associated with traditional username and password systems. By shifting authentication responsibility to Google's robust identity infrastructure, T-SAP ensures that every login is verified, encrypted, and protected against unauthorized access.</p>
      <br/>
      <h3 style="margin-top:24px;">Signal Simulator</h3>
      <p>Run detailed traffic light scenarios with ease. The T-SAP Signal Simulator provides a realistic Brooklyn intersection environment complete with multi-phase signal control, lane-specific traffic management, and real-time vehicle behavior modeling. This tool serves as a critical resource for the New York State Department of Movement in analyzing and optimizing urban traffic flow.</p>
    </div>
  </div>
</div>

<div class="section">
  <h2 class="section-title">Projects</h2>
  <p class="section-sub">Manage your traffic signal simulations efficiently.</p>
  <div class="two-col">
    <img src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&q=80" alt="Projects" />
    <div class="two-col-text">
      <h3>Current Tasks</h3>
      <p>Track ongoing simulation setups and monitor authentication processes to ensure secure access and smooth operation within T-SAP. The projects module allows authorized users to manage active traffic signal simulation scenarios, review authentication events, and coordinate system updates. Each task is logged and tracked to maintain full operational transparency and accountability across the T-SAP platform.</p>
      <a href="/T-SAP_Capstone.docx" download style="display:inline-block;margin-top:16px;background:#2563eb;color:#fff;padding:10px 24px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">&#128196; Download Capstone Document</a>
    </div>
  </div>
</div>

<div class="section light">
  <div class="two-col reverse">
    <img src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800&q=80" alt="Upcoming Features" />
    <div class="two-col-text">
      <h3>Upcoming Features - Air Daggs</h3>
      <p>Air Daggs is the next major initiative in the T-SAP development roadmap, representing a significant leap forward in intelligent traffic management technology. Air Daggs will introduce four powerful capabilities to the platform:</p>
      <p><strong>AI Traffic Signal Optimizer:</strong> Air Daggs will function as an AI-powered signal timing system that analyzes real-time traffic flow from the Brooklyn simulator and automatically adjusts signal phases to reduce congestion. Instead of manual phase control, Air Daggs will learn traffic patterns and optimize green and red timing dynamically using machine learning algorithms.</p>
      <p><strong>Aerial Drone Traffic Monitoring:</strong> Air Daggs will integrate UAV drone surveillance to monitor intersections from above and feed live data directly into the T-SAP simulator. Drone footage will sync with the Brooklyn Traffic Simulator to reflect real-world intersection conditions for NYSDOT planners.</p>
      <p><strong>Advanced Dashboard Analytics:</strong> Air Daggs will power an analytics engine that processes login data, simulator usage patterns, and traffic behavior metrics to generate detailed reports for administrators. This will give the New York State Department of Movement actionable insights into intersection performance and system usage.</p>
      <p><strong>Automated Incident Detection:</strong> Air Daggs will monitor the simulator in real time for anomalies such as accidents, signal failures, and unusual traffic patterns, automatically alerting administrators and logging incidents for review. This aligns with T-SAP's SRS requirements for AI-driven signal optimization and a historical traffic data lake supporting predictive modeling.</p>
    </div>
  </div>
</div>

<footer>
  <div class="footer-inner">
    <div style="display:flex;gap:24px;">
      <a href="https://www.instagram.com/sequence2/" target="_blank" style="color:#ccc;text-decoration:none;font-size:14px;">Instagram</a>
      <a href="https://www.linkedin.com/in/deshaun-r-1a813b16/" target="_blank" style="color:#ccc;text-decoration:none;font-size:14px;">LinkedIn</a>
      <a href="https://www.facebook.com/" target="_blank" style="color:#ccc;text-decoration:none;font-size:14px;">Facebook</a>
    </div>
    <div style="display:flex;gap:20px;">
      <a href="https://docs.google.com/document/d/1mLurB8z2F8Qh6wmYA5omxrhTGsjuUDyh/edit?usp=sharing" target="_blank" style="color:#ccc;text-decoration:none;font-size:13px;">Terms of Service</a>
      <a href="https://docs.google.com/document/d/13acpjMNeYODdsfWYrtFOwSMZVRbXlwfn/edit?usp=sharing" target="_blank" style="color:#ccc;text-decoration:none;font-size:13px;">Privacy Policy</a>
    </div>
    <a href="/contact" class="btn-contact">Contact us</a>
  </div>
  <p class="footer-copy">© 2026 T-SAP. All Rights Reserved.</p>
</footer>

</body>
</html>`);
});


app.get('/admin/logins', requireLogin, async (req, res) => {
  const [logins] = await db.query('SELECT * FROM user_logins ORDER BY login_time DESC LIMIT 100');
  let html = '<h1>Login Log</h1><table border=1><tr><th>Email</th><th>IP</th><th>Time</th><th>Status</th></tr>';
  logins.forEach(l => { html += `<tr><td>${l.email}</td><td>${l.ip_address}</td><td>${l.login_time}</td><td>${l.status}</td></tr>`; });
  res.send(html + '</table>');
});

app.use(express.static('/var/www/html'));
app.listen(3000, () => console.log('Server running on port 3000'));
