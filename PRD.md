# Halal Map — Product Requirements Document (PRD)

## 1. Product Overview

**Product name:** Halal Map

**Purpose:**
Halal Map is an interactive web platform that helps Muslim consumers discover halal-friendly businesses, mosques, events, jobs, and services in Hannover, Germany and surrounding areas. It provides a verified business directory, community feedback, halal compliance assessment, premium business listings, and an admin dashboard for platform management.

**Target audience:**
- Muslim consumers seeking halal restaurants, shops, services, and mosques
- Business owners who want to promote halal-friendly establishments
- Administrators who verify business claims, manage content, and moderate the platform

**Core value proposition:**
- Let users find halal-friendly businesses on a map quickly
- Provide trusted verification through Halal+ scoring and premium listings
- Enable business owners to manage listings, ads, jobs, and compliance assessments
- Give admins full control over content, reviews, submissions, analytics, and user management

## 2. Goals

### Primary goals
- Make halal-friendly businesses highly discoverable via map search and filters
- Enable users to access accurate business details, ratings, stories, events, and prayer times
- Offer a fast, mobile-friendly experience with map-based discovery
- Deliver a trusted verification path through Halal Premium and Halal Plus

### Secondary goals
- Grow the database of verified halal businesses and mosques
- Drive business adoption through premium exposure, ad requests, and story updates
- Provide admins with actionable analytics and moderation tools
- Support community review and feedback mechanisms

## 3. Key Product Features

### Customer-facing features
- Interactive map view (`map.php`) with markers for businesses, mosques, events, jobs, and ads
- Search and filtering by category, halal status, city, price, rating, and keywords
- Business detail pages with photos, location, opening hours, halal score, user reviews, and stories
- Story and event browsing with timeline cards and dedicated viewers
- Prayer times and Quran audio widget for local context
- Contact, FAQ, legal pages, pricing, privacy policy, and terms of service
- Submission forms for new businesses and event listings
- Email verification and account registration flows for users and businesses

### Business user features
- Dashboard for businesses to manage their profile, photos, ads, jobs, and stories
- Self-service Halal compliance questionnaire and score tracking
- Ad placement request submission and management
- Job posting and application handling
- Notifications and status updates for pending actions

### Admin features
- Multi-tab admin dashboard with business, user, compliance, ads, events, jobs, stories, reviews, and analytics management
- Approve or reject business submissions, premium status, jobs, and events
- Manage categories, compliance questions, and business rankings
- Review user feedback, story reports, review moderation, and mosque promotions
- Analytics reporting and excluded-IP cleanup for tracking accuracy
- Upload handling for logos, business photos, documents, and thumbnails

### Data and verification features
- Halal compliance scoring through structured question sets and answers
- Verified Plus badge for businesses that meet higher compliance standards
- Feedback collection for business experiences and mosque suggestions
- Ad and sponsorship tracking for business promotion effectiveness

## 4. Functional Requirements

### Authentication and authorization
- Users can register, log in, reset forgotten passwords, and verify email addresses
- Business users can submit and manage listings after authentication
- Admin users have a separate admin session and management permissions
- API endpoints enforce role-based access: public, viewer, admin

### Data management
- Support business, mosque, event, job, ad, and story CRUD operations
- Store public JSON data in `data/*.json` and structured analytics/compliance/story data in SQLite
- Provide search suggestions and geolocation-based business discovery

### Mapping and routing
- Render an interactive map via MapLibre GL JS
- Display markers with custom popups and story rings
- Provide routing/directions using OSRM or similar geocoding services
- Support contextual map overlays such as sponsored cards and weather

### Content moderation
- Allow admins to approve/reject pending submissions, review flags, and moderate reviews
- Collect reports for stories and user-generated content
- Offer business users self-service content updates with moderation workflows

## 5. Non-Functional Requirements

### Performance
- Fast page load for map and dashboard experiences
- Efficient JSON and SQLite access for listing, search, and analytics endpoints
- Defer non-essential scripts like cookie banner and visitor tracking where possible

### Usability
- Responsive design across desktop and mobile browsers
- Clear tab navigation for admin and user dashboards
- Easy submission forms with validation and error feedback

### Security and privacy
- Use session-based admin authentication and API tokens for protected endpoints
- Keep user data private and enforce access controls for sensitive operations
- Comply with cookie consent and GDPR-related requirements

### Reliability
- Maintain platform integrity for all business listings, reviews, and verification data
- Provide administrator tools for cleanup, maintenance, and data repair
- Keep the application functional even when analytics or external services are unavailable

## 6. Technical Stack

### Backend
- PHP 8 for server-side rendering and API endpoints
- SQLite for analytics, compliance answers, and stories storage
- JSON flat files in `data/` for businesses, categories, events, jobs, feedback, and other content
- `api/db.php` and `api/config.php` for shared database and auth logic

### Frontend
- Vanilla JavaScript with modular files for map, admin, and user experiences
- MapLibre GL JS for map rendering and navigation
- Custom CSS per page and feature areas
- Minimal external dependencies; primary assets are shipped from the repo

### Hosting and infrastructure
- Static assets and PHP files served from a standard PHP web host
- Map tile and geocoding services proxied or consumed via external providers
- Optional local diagnostics and analytics scripts for debugging

## 7. User Personas

### Persona 1: Muslim consumer
- Wants to find trusted halal restaurants and mosques nearby
- Uses the interactive map to discover businesses and view ratings
- Reads verification status and community reviews before visiting

### Persona 2: Business owner
- Seeks a low-cost way to list a halal-friendly business
- Uses dashboard tools to update photos, post offers, submit job openings, and apply for premium status
- Wants analytics and feedback to improve visibility

### Persona 3: Platform admin
- Needs a central interface to approve listings, moderate content, and manage users
- Uses analytics to monitor platform usage and quality
- Maintains trust through compliance checks and verification workflows

## 8. Success Metrics

- Number of verified businesses listed and updated
- Map search sessions and clicks on business markers
- Conversion from free listings to Halal Premium / Halal Plus
- Volume of submitted stories, reviews, and event listings
- Admin approval throughput and moderation turnaround time
- User retention and repeat map visits

## 9. Constraints and Assumptions

- The platform is currently optimized for Hannover / Germany but can grow to additional regions
- Business and mosque data rely on manual submission, verification, and community feedback
- JSON-backed data storage is sufficient for the current project size; future growth may require a relational database
- External map and routing services are required for full map functionality

## 10. Future Enhancements

- Extend region coverage beyond Hannover
- Add native mobile app support or progressive web app features
- Add stronger Halal certification workflows with third-party auditors
- Implement advanced search, saved favorites, and personalized recommendations
- Add multi-language support beyond German
