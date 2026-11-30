buatkan planning untuk project photobooth dibawah ini. 
push epic, story, dan task ke github project board : https://github.com/euqith/photobooth.git

# Project Overview
I want to build a professional DSLR Photobooth application. The client requested a web-based UI, but to bypass browser limitations regarding direct USB DSLR control and silent printing, we will build a Local Desktop Web-App using Electron and a Node.js backend. 

# Target Environments & Hardware
Please take note of the cross-platform development and deployment pipeline:
1. Development: macOS (Apple Silicon) + Canon EOS 6D Mark I.
2. Testing: macOS & Windows + Canon EOS 6D Mark I.
3. Production: Windows (PC AIO Touchscreen i5 Gen 6) + Canon EOS 70D (with dummy battery) + Dedicated Photo Printer.

# Tech Stack Consideration
- Frontend: Web technologies (HTML, Tailwind CSS, JS/React) running in Electron (Kiosk/Fullscreen Touchscreen mode).
- Backend: Node.js / Express.
- Real-time Communication: Socket.io (for Live View streaming and hardware trigger sync).
- DSLR Bridging: Need a reliable solution/wrapper (e.g., gphoto2, EDSDK, or child_process CLI) that works on both macOS (for dev/test) and Windows (for prod).
- Printing: Node.js silent printing to Windows Print Spooler without native OS print dialogs.

# Task 1: Competitor Analysis & Feature Mapping
Before we write any code, act as a Photobooth System Architect. 
Please analyze industry-standard photobooth applications (such as DSLRBooth, Darkroom Booth, or Breeze). Based on your analysis, provide a detailed breakdown of:
1. Standard user flows for a touchscreen photobooth (from standby, live view countdown, photo capture, processing/layouting, to printing/sharing).
2. Must-have features for a modern photobooth (e.g., custom overlays/templates, retake options, GIF/Boomerang, QR code generation for digital download).
3. Best practices for handling DSLR states (standby vs capturing) to prevent camera crashes during long events.

# Task 2: Architecture Proposal
After the analysis, propose the best system architecture and node modules we should use to handle the Canon DSLR connection and silent printing seamlessly across both macOS (Dev) and Windows (Prod).

untuk template grid dan layout photo collage seperti pada folder template. Untuk video .mp4 yang ada pada folder template silahkan digunakan untuk splash screen atau loading screen atau apapun nantinya



# Phase 2: Payment Gateway Integration (Self-Service Kiosk Mode)
The photobooth will operate as a commercial self-service kiosk. We need to integrate a Payment Gateway module, specifically generating dynamic QR Codes (QRIS - Indonesian standard payment) for users to scan before the photo session begins.

# User Flow
1. User interacts with the touchscreen and selects a photo package.
2. The Electron frontend requests a transaction.
3. The Node.js backend calls the Payment Gateway API (e.g., Midtrans or Xendit) to generate a dynamic QR Code.
4. The QR Code is displayed on the frontend with a timeout timer (e.g., 5 minutes).
5. Once payment is successful, the UI automatically transitions to the DSLR Live View and starts the countdown.

# Technical Challenge & Constraints
The photobooth runs on a local Windows PC (behind NAT/Router) and does NOT have a public IP. Therefore, it cannot directly receive standard HTTP webhooks from the Payment Gateway when a payment succeeds. 

# Task 1: Architecture Solution for Payment Verification
Please propose the best approach to handle payment verification for a local machine. Consider and compare these two approaches:
- Approach A: HTTP Polling (The local Node.js backend polls the Payment Gateway's transaction status API every 3-5 seconds).
- Approach B: Cloud Relay (Using a lightweight cloud service like Firebase Realtime Database to receive the webhook, while the local Electron app listens to Firebase for real-time state changes). 

# Task 2: State Management & Hardware Safety
While waiting for payment, the Canon DSLR should remain in a safe standby state (Live View OFF) to prevent the sensor from overheating. 
Provide the logic/flow on how to manage the hardware state transitions: 
[Idle/Standby] -> [Generate QR & Wait for Payment] -> [Payment Success Trigger] -> [Wake Up Camera & Start Live View].

-----------------------------------------------------------------

# Phase 3: Hybrid Architecture (Native Kiosk & Cloud Admin) and Retention Policy

We are upgrading the photobooth system to a hybrid architecture. The core capture/print system remains on the local PC, while the Admin Dashboard and Photo History will be migrated to a public cloud web hosting.

Please analyze and implement the following requirements:

## 1. Native App Experience (Browserless)
Even though the photobooth UI is web-based, it must NOT look like a browser. 
- Instruct on how to configure the `Electron` main process (e.g., `BrowserWindow` settings) to launch in a true frameless, fullscreen Kiosk mode on both macOS and Windows. 
- Disable all browser chromes, address bars, context menus (right-click), and keyboard shortcuts (like F5 or Ctrl+R) so it behaves exactly like a native C++/C# desktop application.

## 2. Cloud-Hosted Admin Dashboard & Photo Sync
The Admin Dashboard must be hosted on a public web server (accessible outside the local network).
- Propose a synchronization flow: How should the local Node.js app push the captured photos and transaction history to the remote web hosting securely in the background?
- The cloud server will host the new Admin UI and store the photo history. (Do not generate the UI code yet, see Requirement 4).

## 3. Storage Retention Policy (3-Month Rule)
To prevent the cloud hosting storage from getting full, we need a strict data retention policy.
- Design a mechanism (e.g., Cron job, TTL database index, or background worker) on the cloud server that automatically deletes photo files and their database records if they are older than 3 months.

## 4. Admin UI Revamp (STANDBY INSTRUCTION)
I want to completely redesign the Admin UI to make it highly attractive and modern.
- Acknowledge this requirement, but DO NOT write the frontend code for the Admin UI yet. 
- I will provide the specific CSS and HTML elements/templates I want to use in my next prompt. Just prepare the backend API endpoints (GET history, GET stats, etc.) that this future UI will consume.

## 5. Multi-Tenant SaaS Licensing & Subscription Management
We are adding a commercial subscription and licensing mechanism between the Cloud Platform and local kiosk machines:
1. **User Authentication (Login & Register)**:
   - Users / Event Organizers can register and log in to their cloud dashboard.
   - Super Admin (Owner / Developer / myself) has master access to manage all tenants.
2. **Device Pairing & License Key**:
   - Cloud generates unique License Keys (e.g., `PB-LIC-XXXX-YYYY`) that connect each local photobooth machine to its tenant's cloud account.
   - The local desktop app activates by entering this License Key to authenticate and link sync sessions.
3. **Owner / Super Admin Subscription & Duration Management**:
   - Super Admin can configure flexible subscription durations for each tenant:
     - Preset Durations: Per-Event (1 - 3 Days), Weekly (7 Days), Monthly (30 / 90 / 180 Days), Yearly (365 Days), Lifetime, or Custom Date Picker (select exact start and expiry date/time).
     - Quick Extension Buttons: 1-click extension (`+1 Day`, `+7 Days`, `+30 Days`, `+90 Days`, `+365 Days`).
     - Subscription Freeze / Pause Module: Ability to temporarily freeze a tenant's remaining days during low-season and unfreeze later without losing remaining days.
     - Auto-countdown & Expiry Alerts: Real-time remaining days counter with automated warning alerts at D-7 and D-1 before expiration.
   - Super Admin can view all registered users and assign/modify their subscription status (`ACTIVE`, `TRIAL`, `EXPIRED`, `SUSPENDED`, `PAUSED`), expiration dates, and machine quotas.
   - If a user's subscription expires or is suspended by Super Admin, the local kiosk enforces a license lock (with configurable offline grace period during live events).

Please provide the architecture plan, the Electron configuration snippet for Requirement 1, the retention logic for Requirement 3, and the licensing/subscription system for Requirement 5.

# Phase 4: Deployment & Packaging for Windows (Production)

The final application must be deployed to the client's Windows PC. The client is not technical, so the deployment must be seamless.

Please define the build process and configuration (e.g., using `electron-builder`):
1. Package the entire Electron frontend, the Node.js backend, and all necessary camera/printer binaries into a single, standalone Windows installer (`.exe`, via NSIS).
2. Ensure that the bundled application is completely self-contained. The client must NOT need to manually install Node.js, Python, or configure environment variables on their Windows machine.
3. Provide the exact `package.json` build scripts and configurations required to compile and generate this Windows `.exe` installer, specifically noting how to cross-compile or build it if I am developing on macOS.

![contoh tampilan pembayaran QRIS](image.png)
Elemen template untuk landing page folder : elementtemplate/invezaxxxx
Element Admin page di folder : elementtemplate/downloadable


![2 strip - 3 pose](image-1.png)
![2 strip - 4 pose](image-2.png)
![1 strip - 3/4 pose (masih perlu dikonfirmasi user)](image-3.png)
