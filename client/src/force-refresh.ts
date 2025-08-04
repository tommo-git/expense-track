// Force cache refresh with aggressive cache busting
const timestamp = Date.now();
console.log(`🔄 CACHE REFRESH: ${timestamp}`);
console.log('🚀 NEW HOMEPAGE DESIGN LOADED - Expenses App');

// Clear all caches
if (typeof window !== 'undefined') {
  // Clear localStorage
  try { localStorage.clear(); } catch (e) {}
  
  // Clear sessionStorage  
  try { sessionStorage.clear(); } catch (e) {}
  
  // Add version to body to show changes
  document.addEventListener('DOMContentLoaded', () => {
    document.body.setAttribute('data-version', timestamp.toString());
    console.log('✅ NEW DESIGN LOADED - Check for "💰 Expenses" header');
  });
}