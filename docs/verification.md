# Verification checklist

Run npm test, npm run integration, npm run build, npm run smoke and npm run dist. Launch the unpacked binary via node tests/packaged.cjs. Verify downloaded artifacts against SHA256SUMS. Unsigned installations may trigger OS protection prompts. Follow your organization's security requirements.

- Confirm three sessions with distinct browser contexts. Change the test page and use Inspect to compare resolved findings.
- Check keyboard navigation, focus, contrast and reduction of motion. The primary navigation and initial flow support Persian; some technical tools remain in English.
- Compare a clean layout against intentional right-edge overflow. Scans report contiguous failed samples per suspect, not every possible width. Large steps may miss defects. Dynamic content can change late. No automatic detector establishes visual intent.
- Test mock failures on a controlled fixture and verify the backend receives no intercepted request. Numeric codes affect subsequent fetch/XHR traffic.
- Test cancel, pause, recovery and replay of missing targets. Review timeline for failed loads, coverage gaps and browser crashes.
- Exercise external adapters in an authorized test account before relying on them. Automated adapter checks use mocks.
- Compare screenshots with intentionally changed content and masks. Record CPU, memory and elapsed scan time on the target machine before setting performance thresholds.

No signing certificate or Apple notarization credentials are included. Release assets require the corresponding successful native CI jobs.
