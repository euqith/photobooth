/**
 * Robust cross-browser clipboard copy helper.
 * Works seamlessly in:
 * - Secure Contexts (HTTPS & localhost) via navigator.clipboard
 * - Insecure Contexts (HTTP over local Wi-Fi / IP) via textarea execCommand
 * - Mobile webviews and Electron sandboxes
 */
export async function copyToClipboard(text) {
    if (!text)
        return false;
    // 1. Try modern async Clipboard API if available and context is secure
    try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    }
    catch (err) {
        // Fallback to legacy execCommand below
    }
    // 2. Fallback to hidden textarea with document.execCommand('copy')
    try {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        textArea.setAttribute('readonly', '');
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        textArea.setSelectionRange(0, text.length);
        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);
        if (successful)
            return true;
    }
    catch (err) {
        console.warn('[Clipboard] execCommand copy failed:', err);
    }
    // 3. Fallback: prompt dialog so the user can easily copy manually
    try {
        window.prompt('Salin teks di bawah ini (Ctrl+C / Cmd+C lalu Enter):', text);
        return true;
    }
    catch {
        return false;
    }
}
