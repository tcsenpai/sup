# LANShare - Design Guidelines

> Design context and principles for all future development on LANShare

---

## Design Context

### Users
**Primary Users**: Anyone on the same WiFi who needs to quickly share something between devices
- **Lazy users** - they won't read instructions, won't configure anything
- **Context**: "I have this file on my phone and need it on my laptop NOW"
- **Job to be done**: Transfer files/text/URLs from device A to device B with zero friction
- **Pain points**: AirDrop only works Apple-to-Apple, messaging yourself is annoying, cloud upload is slow
- **Success metric**: Time from "I want to share" to "It's done" < 10 seconds

### Brand Personality
**Three words**: Instant, Effortless, Friendly

**Voice & Tone**:
- Speak like a helpful friend, not a manual
- Use verbs ("Drop files here", "Sending...", "Received!")
- No jargon (no "WebRTC", "P2P", "establishing connection" in UI)
- Celebrate success with delight (animations, positive feedback)
- Fail gracefully with empathy ("Couldn't connect - try again?")

**Emotional Goals**:
- **Confidence**: "This just works"
- **Delight**: "That was surprisingly easy"
- **Trust**: "My files are staying between my devices"

### Aesthetic Direction
**Visual Tone**: Native Apple-like, playful, MINIMAL

**References**:
- **Snapdrop** - The gold standard for simplicity
- **iOS AirDrop** - Visual language, animations, iconography
- **Apple Design** - SF-style icons, blur effects, spring animations

**Anti-References** (What to avoid):
- **LocalSend** - Too many steps, too many options
- **Feem** - Cluttered, ad-heavy
- **Any "Send" button** - Should be automatic/drag-drop driven

**Theme**: Light mode primary, dark mode supported

---

## Design Principles

### 1. Zero Friction
**Every interaction must be optional or automatic.**
- Auto-generate names from hostname
- Land directly on main screen
- No "connect" buttons - discovery is automatic
- No room codes, passwords, or configuration
- Files send on drop, no confirmation

**Implementation**: 
- Remove setup flows entirely
- Auto-reconnect on disconnect
- Preserve state across reloads

### 2. Native Feel
**Should feel like part of the OS, not a website.**
- Use system fonts (Inter as fallback to SF Pro)
- Native-style icons (outlined, 1.5px stroke)
- Blur effects on headers (backdrop-filter)
- Spring animations (cubic-bezier with bounce)
- Touch-optimized targets (min 44px)

**Implementation**:
- `-webkit-backdrop-filter` for frosted glass
- iOS-style alerts and modals
- Native context menus where possible

### 3. Progressive Disclosure
**Show complexity only when needed.**
- Default view: Just the devices grid
- Actions appear on selection
- Advanced options hidden behind "..."
- Settings minimal (name change only)

**Implementation**:
- Empty state guides first use
- Device count always visible
- Selected state clearly indicated with gradient border

### 4. Delight in Details
**Every interaction should feel alive.**
- Device appears with pop animation
- Drag overlay with bounce
- Transfer progress as circular ring
- Toast notifications slide in with spring
- Haptic feedback on mobile (where supported)

**Implementation**:
- Use `cubic-bezier(0.34, 1.56, 0.64, 1)` for bouncy animations
- Stagger device appearances by 50ms
- Pulse animations for "searching" states

### 5. Invisible Tech
**WebRTC, Socket.io, transfers happen behind the scenes.**
- Never show "connecting..." for more than 2 seconds
- No technical errors in UI ("Connection failed" not "WebRTC handshake error")
- Progress indicators only for file transfers
- Auto-retry connections silently

**Implementation**:
- Connection status in header (green dot = good, red = retrying)
- Transfer modal shows real progress
- Graceful degradation (if P2P fails, fallback to server relay)

---

## Visual System

### Color Palette
```css
/* Primary - iOS Blue */
--primary: #007AFF;
--primary-light: #5AC8FA;
--primary-dark: #0051D5;

/* Semantic */
--success: #34C759;  /* iOS Green */
--warning: #FF9500;  /* iOS Orange */
--danger: #FF3B30;   /* iOS Red */

/* Neutrals (Gray scale) */
--gray-50: #F9FAFB;   /* Page background */
--gray-100: #F3F4F6;  /* Card backgrounds */
--gray-200: #E5E7EB;  /* Borders */
--gray-300: #D1D5DB;  /* Disabled */
--gray-400: #9CA3AF;  /* Placeholder text */
--gray-500: #6B7280;  /* Secondary text */
--gray-600: #4B5563;  /* Body text */
--gray-700: #374151;  /* Headings */
--gray-800: #1F2937;  /* Emphasis */
--gray-900: #111827;  /* Primary text */
```

### Typography
- **Font**: `Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
- **Scale**: 
  - App title: 1rem/600
  - Section headers: 0.9375rem/600 uppercase
  - Body: 0.9375rem/400
  - Labels: 0.8125rem/500
  - Device names: 0.8125rem/500
- **Line height**: 1.5

### Spacing Scale
```css
--space-1: 0.25rem;   /* 4px */
--space-2: 0.5rem;    /* 8px */
--space-3: 0.75rem;   /* 12px */
--space-4: 1rem;      /* 16px */
--space-5: 1.25rem;   /* 20px */
--space-6: 1.5rem;    /* 24px */
--space-8: 2rem;      /* 32px */
--space-10: 2.5rem;   /* 40px */
--space-12: 3rem;     /* 48px */
```

### Border Radius
```css
--radius-sm: 0.375rem;   /* 6px - Buttons */
--radius-md: 0.5rem;     /* 8px - Inputs */
--radius-lg: 0.75rem;    /* 12px - Cards */
--radius-xl: 1rem;       /* 16px - Modals */
--radius-2xl: 1.5rem;    /* 24px - Large cards */
--radius-full: 9999px;   /* Pills, avatars */
```

### Shadows
```css
--shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.1);
--shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
--shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
--shadow-xl: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
--shadow-glow: 0 0 40px rgba(0, 122, 255, 0.15);
```

### Transitions
```css
--transition-fast: 150ms cubic-bezier(0.4, 0, 0.2, 1);
--transition-base: 200ms cubic-bezier(0.4, 0, 0.2, 1);
--transition-slow: 300ms cubic-bezier(0.4, 0, 0.2, 1);
--transition-spring: 500ms cubic-bezier(0.34, 1.56, 0.64, 1);
```

---

## Component Patterns

### Device Card
```
[Device Avatar - 56px circle with emoji]
[Device Name - centered, truncated]

States:
- Default: White bg, subtle shadow
- Hover: Lift + gradient border hint
- Selected: Blue border + pulsing glow
- Appearing: Scale 0.8 → 1.0 with spring
```

### Action Cards (Message / Files)
```
[Icon - 48px rounded square]
[Label - centered]

Hover: Icon scales + rotates slightly, color fills blue
Active: Scale down slightly
```

### Toast Notifications
```
Slide up from bottom with spring
Progress bar at bottom (auto-dismiss in 3s)
Types: success (green), error (red), info (gray)
```

### Modals
```
Backdrop: Blur + darken
Content: Scale in with spring
Close: X button top-right or Escape key
Overlay click closes (except progress modals)
```

---

## Accessibility Requirements

### Minimum Standards
- **WCAG 2.1 AA** compliance
- All interactive elements keyboard accessible
- Focus states visible (blue ring)
- Color contrast 4.5:1 minimum
- Touch targets 44x44px minimum

### Reduced Motion
```css
@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

### Dark Mode
```css
@media (prefers-color-scheme: dark) {
  /* Full dark palette defined in CSS */
}
```

---

## File Structure

```
lanshare/
├── server.js           # Node.js server (don't touch styles here)
├── public/
│   ├── index.html      # Single page structure
│   ├── style.css       # All styles + design tokens
│   └── app.js          # All interaction logic
├── AGENTS.md           # This file
└── README.md           # User docs
```

---

## Development Guidelines

### When Adding Features
1. **Does it add friction?** → Reconsider
2. **Can it be automatic?** → Make it automatic
3. **Does it fit the "Apple minimal" aesthetic?** → Simplify
4. **Is the animation purposeful?** → Use spring physics
5. **Is error text user-friendly?** → Rewrite without jargon

### Testing Checklist
- [ ] Works on iPhone Safari
- [ ] Works on Android Chrome
- [ ] Dark mode looks good
- [ ] Reduced motion respected
- [ ] Keyboard navigation works
- [ ] No layout shifts on load

---

## Future Considerations

### Potential Features (Evaluate Against Principles)
- QR code sharing (for non-LAN) - minimal implementation
- Clipboard history - keep it simple
- Multiple file selection - drag and drop already works
- Image previews - maybe, if fast
- Settings panel - resist adding, use smart defaults

### Things to Never Add
- User accounts
- Cloud storage
- Chat/messaging features
- File organization
- Analytics/tracking
- Ads

---

*Last updated: February 2026*
*For any design decisions, refer back to the 5 principles: Zero Friction, Native Feel, Progressive Disclosure, Delight in Details, Invisible Tech*
