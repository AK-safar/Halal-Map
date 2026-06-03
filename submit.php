<!doctype html>
<html lang="de">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Submit Business — Halal Map</title>
<link rel="icon" type="image/x-icon" href="media/logos/favicon.ico" />
<link rel="icon" type="image/png" sizes="32x32" href="media/logos/favicon-32x32.png" />
<link rel="icon" type="image/png" sizes="16x16" href="media/logos/favicon-16x16.png" />
<link rel="apple-touch-icon" sizes="180x180" href="media/logos/apple-touch-icon.png" />
<link rel="manifest" href="media/logos/site.webmanifest" />
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="css/submit.css">
</head>
<body>
<div class="card">
  <h1>Suggest a Business</h1>
  <p class="desc">Submit a halal business to be added to the map. Our team will review your submission.</p>

  <label>Your Name (optional)</label>
  <input type="text" id="sub-name" placeholder="Your name" />

  <label>Business Name *</label>
  <input type="text" id="sub-biz" placeholder="Business name" />

  <label>Category</label>
  <select id="sub-cat">
    <option value="food_beverage">Food & Beverage</option>
    <option value="retail_shopping">Retail & Shopping</option>
    <option value="media_marketing">Media & Marketing</option>
  </select>

  <label>Subcategory</label>
  <input type="text" id="sub-sub" placeholder="e.g. Arabic Restaurants" />

  <label>Street</label>
  <input type="text" id="sub-street" placeholder="Street name" />

  <label>House Number</label>
  <input type="text" id="sub-hnum" placeholder="12" />

  <label>Postal Code</label>
  <input type="text" id="sub-zip" placeholder="30159" />

  <label>City</label>
  <input type="text" id="sub-city" placeholder="Hannover" />

  <label>Description</label>
  <textarea id="sub-desc" placeholder="Describe the business..."></textarea>

  <label>Website</label>
  <input type="text" id="sub-web" placeholder="https://example.com" />

  <label>Halal Certification / Reason</label>
  <textarea id="sub-halal" placeholder="Why is this business halal?"></textarea>

  <button id="sub-btn">Submit for Review</button>
  <div id="sub-msg" class="msg"></div>
  <div class="link"><a href="register.php">Create an account</a> · <a href="map.php">Back to Map</a></div>
</div>

<script src="js/submit.js"></script>
<script src="js/visitor-tracker-minimal.js"></script>
</body>
</html>
