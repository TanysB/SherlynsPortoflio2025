// Enhanced Security Configuration
const SECURITY_CONFIG = {
    passwordHash: localStorage.getItem('adminPasswordHash') || null,
    maxLoginAttempts: 3,
    lockoutDuration: 15 * 60 * 1000, // 15 minutes
    sessionTimeout: 2 * 60 * 60 * 1000, // 2 hours
};

let loginAttempts = parseInt(localStorage.getItem('loginAttempts') || '0');
let lastAttempt = parseInt(localStorage.getItem('lastAttempt') || '0');
let isLoggedIn = false;
let sessionStart = 0;
let articles = JSON.parse(localStorage.getItem('articles') || '[]');
let selectedTags = [];
let activeFilters = {
    search: '',
    journalism: '',
    content: ''
};

// Setup function for first-time users (available in console)
window.setupPassword = async function(password) {
    if (!password || password.length < 8) {
        console.error('Password must be at least 8 characters long');
        return;
    }
    
    const hash = await hashPassword(password);
    localStorage.setItem('adminPasswordHash', hash);
    SECURITY_CONFIG.passwordHash = hash;
    console.log('✅ Password setup complete! Refresh the page and login.');
};

// Enhanced password hashing with salt
async function hashPassword(password) {
    const salt = 'sherlyn_portfolio_2024';
    const encoder = new TextEncoder();
    const data = encoder.encode(password + salt);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Enhanced security checks
function isLockedOut() {
    if (loginAttempts >= SECURITY_CONFIG.maxLoginAttempts) {
        const timeSinceLastAttempt = Date.now() - lastAttempt;
        return timeSinceLastAttempt < SECURITY_CONFIG.lockoutDuration;
    }
    return false;
}

function isSessionExpired() {
    if (!isLoggedIn) return true;
    return (Date.now() - sessionStart) > SECURITY_CONFIG.sessionTimeout;
}

function resetLoginAttempts() {
    loginAttempts = 0;
    localStorage.removeItem('loginAttempts');
    localStorage.removeItem('lastAttempt');
}

function incrementLoginAttempts() {
    loginAttempts++;
    lastAttempt = Date.now();
    localStorage.setItem('loginAttempts', loginAttempts.toString());
    localStorage.setItem('lastAttempt', lastAttempt.toString());
}

// Password strength checking
function checkPasswordStrength(password) {
    const strengthDiv = document.getElementById('passwordStrength');
    if (!password) {
        strengthDiv.innerHTML = '';
        return;
    }

    let strength = 0;
    if (password.length >= 8) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/\d/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;

    if (strength < 2) {
        strengthDiv.innerHTML = '<span style="color: #dc3545;">Weak password</span>';
    } else if (strength < 4) {
        strengthDiv.innerHTML = '<span style="color: #ffc107;">Medium strength</span>';
    } else {
        strengthDiv.innerHTML = '<span style="color: #28a745;">Strong password</span>';
    }
}

// Toggle password visibility
function togglePasswordVisibility() {
    const passwordInput = document.getElementById('password');
    const toggleBtn = document.querySelector('.password-toggle');
    
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        toggleBtn.textContent = '🙈';
    } else {
        passwordInput.type = 'password';
        toggleBtn.textContent = '👁️';
    }
}

// Input validation and sanitization
function sanitizeInput(input) {
    const div = document.createElement('div');
    div.textContent = input;
    return div.innerHTML;
}

function validateURL(url) {
    if (!url) return true;
    try {
        new URL(url);
        return true;
    } catch {
        return false;
    }
}

// YouTube URL processing
function extractYouTubeVideoId(url) {
    if (!url) return null;
    
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
        /youtube\.com\/watch\?.*v=([a-zA-Z0-9_-]{11})/
    ];
    
    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
    }
    return null;
}

// FILTERING SYSTEM
function updateActiveFiltersDisplay() {
    const container = document.getElementById('activeFilters');
    const filters = [];

    if (activeFilters.search) {
        filters.push(`Search: "${activeFilters.search}"`);
    }
    if (activeFilters.journalism) {
        filters.push(activeFilters.journalism);
    }
    if (activeFilters.content) {
        filters.push(activeFilters.content);
    }

    if (filters.length === 0) {
        container.innerHTML = '<span class="no-filters-message">No active filters</span>';
    } else {
        container.innerHTML = filters.map(filter => `
            <span class="active-filter-tag">
                ${filter}
                <button type="button" class="remove-filter" onclick="removeFilter('${filter}')">×</button>
            </span>
        `).join('');
    }
}

function removeFilter(filterText) {
    if (filterText.startsWith('Search:')) {
        activeFilters.search = '';
        document.getElementById('searchInput').value = '';
    } else {
        // Check if it's a journalism type
        const journalismOptions = ['Broadcast Journalism', 'Digital Journalism', 'Photojournalism', 'Print Journalism'];
        if (journalismOptions.includes(filterText)) {
            activeFilters.journalism = '';
            document.getElementById('journalismFilter').value = '';
        } else {
            activeFilters.content = '';
            document.getElementById('contentFilter').value = '';
        }
    }
    
    updateActiveFiltersDisplay();
    filterArticles();
}

function clearAllFilters() {
    activeFilters = {
        search: '',
        journalism: '',
        content: ''
    };
    
    document.getElementById('searchInput').value = '';
    document.getElementById('journalismFilter').value = '';
    document.getElementById('contentFilter').value = '';
    
    updateActiveFiltersDisplay();
    filterArticles();
}

function filterArticles() {
    const filteredArticles = articles.filter(article => {
        // Search term filter
        const matchesSearch = !activeFilters.search || 
            article.title.toLowerCase().includes(activeFilters.search.toLowerCase()) ||
            article.description.toLowerCase().includes(activeFilters.search.toLowerCase()) ||
            (article.tags && article.tags.some(tag => 
                tag.toLowerCase().includes(activeFilters.search.toLowerCase())
            ));

        // Journalism type filter
        const matchesJournalism = !activeFilters.journalism || 
            (article.tags && article.tags.includes(activeFilters.journalism));

        // Content type filter
        const matchesContent = !activeFilters.content || 
            (article.tags && article.tags.includes(activeFilters.content));

        return matchesSearch && matchesJournalism && matchesContent;
    });

    // Update results count
    const resultsDiv = document.getElementById('filterResults');
    const hasActiveFilters = activeFilters.search || activeFilters.journalism || activeFilters.content;
    
    if (hasActiveFilters) {
        resultsDiv.textContent = `Showing ${filteredArticles.length} of ${articles.length} articles`;
    } else {
        resultsDiv.textContent = '';
    }

    // Show/hide articles with animation
    document.querySelectorAll('.article-card').forEach(card => {
        const articleId = parseInt(card.getAttribute('data-id'));
        const isVisible = filteredArticles.some(article => article.id === articleId);
        
        if (isVisible) {
            card.classList.remove('filtered-out');
            card.classList.add('filtered-in');
        } else {
            card.classList.remove('filtered-in');
            card.classList.add('filtered-out');
        }
    });

    // Highlight matching tags
    highlightMatchingTags();
}

function highlightMatchingTags() {
    document.querySelectorAll('.article-tag').forEach(tagElement => {
        const tagText = tagElement.textContent;
        const isHighlighted = tagText === activeFilters.journalism || 
                            tagText === activeFilters.content ||
                            (activeFilters.search && tagText.toLowerCase().includes(activeFilters.search.toLowerCase()));
        
        if (isHighlighted) {
            tagElement.classList.add('highlighted');
        } else {
            tagElement.classList.remove('highlighted');
        }
    });
}

function setupFilterControls() {
    // Search input
    const searchInput = document.getElementById('searchInput');
    let searchTimeout;

    searchInput.addEventListener('input', function() {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            activeFilters.search = this.value.trim();
            updateActiveFiltersDisplay();
            filterArticles();
        }, 300); // Debounce search
    });

    // Journalism type dropdown
    document.getElementById('journalismFilter').addEventListener('change', function() {
        activeFilters.journalism = this.value;
        updateActiveFiltersDisplay();
        filterArticles();
    });

    // Content type dropdown
    document.getElementById('contentFilter').addEventListener('change', function() {
        activeFilters.content = this.value;
        updateActiveFiltersDisplay();
        filterArticles();
    });
}

// Make tags clickable for filtering
function makeTagsClickable() {
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('article-tag')) {
            const tagText = e.target.textContent;
            
            // Determine which dropdown this tag belongs to
            const journalismOptions = ['Broadcast Journalism', 'Digital Journalism', 'Photojournalism', 'Print Journalism'];
            
            if (journalismOptions.includes(tagText)) {
                activeFilters.journalism = tagText;
                document.getElementById('journalismFilter').value = tagText;
            } else {
                activeFilters.content = tagText;
                document.getElementById('contentFilter').value = tagText;
            }
            
            updateActiveFiltersDisplay();
            filterArticles();
            
            // Scroll to filter section
            document.querySelector('.filter-section').scrollIntoView({ 
                behavior: 'smooth', 
                block: 'start' 
            });
        }
    });
}

// Main toggle function
function toggleAdmin() {
    if (isSessionExpired() && isLoggedIn) {
        logout();
        showMessage('error', 'Session expired. Please log in again.');
    }

    const loginForm = document.getElementById('loginForm');
    const articleForm = document.getElementById('articleForm');
    
    if (isLoggedIn) {
        articleForm.style.display = articleForm.style.display === 'none' ? 'block' : 'none';
        loginForm.style.display = 'none';
    } else {
        loginForm.style.display = loginForm.style.display === 'none' ? 'block' : 'none';
        articleForm.style.display = 'none';
    }
}

function cancelLogin() {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('password').value = '';
    document.getElementById('passwordStrength').innerHTML = '';
    hideAllMessages();
}

// Password login
async function loginWithPassword() {
    const password = document.getElementById('password').value;
    const errorDiv = document.getElementById('loginError');
    const infoDiv = document.getElementById('loginInfo');

    if (!SECURITY_CONFIG.passwordHash) {
        infoDiv.textContent = 'Please set up your password first using the console command above.';
        infoDiv.style.display = 'block';
        return;
    }

    if (isLockedOut()) {
        const remainingTime = Math.ceil((SECURITY_CONFIG.lockoutDuration - (Date.now() - lastAttempt)) / 60000);
        errorDiv.textContent = `Account locked. Try again in ${remainingTime} minutes.`;
        errorDiv.style.display = 'block';
        return;
    }

    if (!password) {
        errorDiv.textContent = 'Please enter your password.';
        errorDiv.style.display = 'block';
        return;
    }

    try {
        const hashedPassword = await hashPassword(password);
        
        if (hashedPassword === SECURITY_CONFIG.passwordHash) {
            successfulLogin();
        } else {
            failedLogin();
        }
    } catch (error) {
        errorDiv.textContent = 'Login error occurred.';
        errorDiv.style.display = 'block';
    }
}

// Successful login handler
function successfulLogin() {
    isLoggedIn = true;
    sessionStart = Date.now();
    resetLoginAttempts();
    
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('articleForm').style.display = 'block';
    document.getElementById('adminToggle').classList.add('logged-in');
    document.getElementById('adminToggle').textContent = '✓';
    document.getElementById('password').value = '';
    document.getElementById('passwordStrength').innerHTML = '';
    
    const quickSetup = document.getElementById('quickSetup');
    if (quickSetup) quickSetup.style.display = 'none';
    
    document.body.classList.add('admin-logged-in');
    hideAllMessages();
    showMessage('success', 'Successfully logged in!');
}

// Failed login handler
function failedLogin() {
    const errorDiv = document.getElementById('loginError');
    incrementLoginAttempts();
    const remainingAttempts = SECURITY_CONFIG.maxLoginAttempts - loginAttempts;
    
    if (remainingAttempts > 0) {
        errorDiv.textContent = `Incorrect password. ${remainingAttempts} attempts remaining.`;
    } else {
        errorDiv.textContent = 'Account locked due to failed attempts.';
    }
    errorDiv.style.display = 'block';
}

// Logout function
function logout() {
    isLoggedIn = false;
    sessionStart = 0;
    document.getElementById('articleForm').style.display = 'none';
    document.getElementById('adminToggle').classList.remove('logged-in');
    document.getElementById('adminToggle').textContent = 'A';
    document.body.classList.remove('admin-logged-in');
    clearForm();
    hideAllMessages();
}

// Tag management functions
function initializeTagSelection() {
    document.getElementById('journalismTypeSelect').addEventListener('change', function() {
        if (this.value && !selectedTags.includes(this.value)) {
            selectedTags.push(this.value);
            updateSelectedTagsDisplay();
            this.value = '';
        }
    });

    document.getElementById('contentTypeSelect').addEventListener('change', function() {
        if (this.value && !selectedTags.includes(this.value)) {
            selectedTags.push(this.value);
            updateSelectedTagsDisplay();
            this.value = '';
        }
    });

    document.getElementById('customTag').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            addCustomTagFromInput();
        }
    });
}

function addCustomTagFromInput() {
    const customTagInput = document.getElementById('customTag');
    const tagName = customTagInput.value.trim();
    
    if (tagName && !selectedTags.includes(tagName)) {
        selectedTags.push(tagName);
        updateSelectedTagsDisplay();
        customTagInput.value = '';
    }
}

function removeTag(tagName) {
    selectedTags = selectedTags.filter(tag => tag !== tagName);
    updateSelectedTagsDisplay();
}

function updateSelectedTagsDisplay() {
    const container = document.getElementById('selectedTags');
    
    if (selectedTags.length === 0) {
        container.innerHTML = '<span class="no-tags-message">No tags selected</span>';
    } else {
        container.innerHTML = selectedTags.map(tag => `
            <span class="selected-tag">
                ${tag}
                <button type="button" class="remove-tag" onclick="removeTag('${tag}')">×</button>
            </span>
        `).join('');
    }
}

function addArticle() {
    if (isSessionExpired()) {
        showMessage('error', 'Session expired. Please log in again.');
        logout();
        return;
    }

    const title = sanitizeInput(document.getElementById('title').value.trim());
    const author = sanitizeInput(document.getElementById('author').value.trim());
    const date = document.getElementById('date').value;
    const description = sanitizeInput(document.getElementById('description').value.trim());
    const link = document.getElementById('link').value.trim();
    const image = document.getElementById('image').value.trim();
    const video = document.getElementById('video').value.trim();

    if (link && !validateURL(link)) {
        showMessage('error', 'Please enter a valid article URL.');
        return;
    }

    if (image && !validateURL(image)) {
        showMessage('error', 'Please enter a valid image URL.');
        return;
    }

    if (video && !validateURL(video)) {
        showMessage('error', 'Please enter a valid YouTube URL.');
        return;
    }

    let videoId = null;
    if (video) {
        videoId = extractYouTubeVideoId(video);
        if (!videoId) {
            showMessage('error', 'Please enter a valid YouTube URL (youtube.com/watch?v= or youtu.be/).');
            return;
        }
    }

    if (!title && !description) {
        showMessage('error', 'Please provide at least a title or description.');
        return;
    }

    const newArticle = {
        id: Date.now(),
        title: title || 'Untitled Article',
        author: author || 'Sherlyn America Rodriguez',
        date: date || new Date().toISOString().split('T')[0],
        description: description || 'No description provided.',
        link: link || null, // Changed from '#' to null
        image: image || null,
        videoId: videoId,
        tags: [...selectedTags]
    };

    articles.unshift(newArticle);
    localStorage.setItem('articles', JSON.stringify(articles));
    renderArticles();
    showMessage('success', 'Article added successfully!');
    clearForm();
}

function clearForm() {
    document.getElementById('title').value = '';
    document.getElementById('author').value = 'Sherlyn America Rodriguez';
    document.getElementById('date').value = '';
    document.getElementById('description').value = '';
    document.getElementById('link').value = '';
    document.getElementById('image').value = '';
    document.getElementById('video').value = '';
    
    selectedTags = [];
    document.getElementById('journalismTypeSelect').value = '';
    document.getElementById('contentTypeSelect').value = '';
    document.getElementById('customTag').value = '';
    updateSelectedTagsDisplay();
}

function showMessage(type, message) {
    hideAllMessages();
    const div = document.getElementById(type);
    if (div) {
        div.textContent = message;
        div.style.display = 'block';
        setTimeout(() => div.style.display = 'none', 5000);
    }
}

function hideAllMessages() {
    document.querySelectorAll('.success-message, .error-message, .info-message').forEach(el => {
        el.style.display = 'none';
    });
}

function renderArticles() {
    const grid = document.getElementById('articlesGrid');
    
    if (articles.length === 0) {
        grid.innerHTML = `
            <div class="no-articles">
                No articles published yet.<br>
                <span style="font-size: 0.9rem; opacity: 0.8;">Use the admin panel to add your first article!</span>
            </div>
        `;
        return;
    }
    
    grid.innerHTML = articles.map(article => {
        let mediaSection = '';
        if (article.videoId) {
            mediaSection = `
                <div class="article-media">
                    <iframe width="100%" height="250" src="https://www.youtube.com/embed/${article.videoId}" 
                            frameborder="0" allowfullscreen 
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                            style="border-radius: 8px;"></iframe>
                </div>
            `;
        } else if (article.image) {
            mediaSection = `
                <div class="article-media">
                    <img src="${article.image}" alt="${article.title}" class="article-image" 
                         onerror="this.parentElement.style.display='none'">
                </div>
            `;
        }

        const tagsSection = article.tags && article.tags.length > 0 ? `
            <div class="article-tags">
                ${article.tags.map(tag => `<span class="article-tag" title="Click to filter by this tag">${tag}</span>`).join('')}
            </div>
        ` : '';
        
        return `
            <div class="article-card filtered-in" data-id="${article.id}">
                <button class="delete-btn" onclick="deleteArticle(${article.id})" title="Delete article">×</button>
                ${mediaSection}
                <div class="article-content">
                    ${tagsSection}
                    <h3 class="article-headline">${article.title}</h3>
                    <div class="article-meta">
                        <span class="author">${article.author}</span> | 
                        <span class="date">${new Date(article.date).toLocaleDateString('en-US', { 
                            year: 'numeric', 
                            month: 'long', 
                            day: 'numeric' 
                        })}</span>
                    </div>
                    <p class="article-description">${article.description}</p>
                    ${article.link && article.link.trim() !== '' ? `
                        <div class="article-footer">
                            <a href="${article.link}" target="_blank" class="article-link">
                                <span>Read Full Article</span>
                                <span class="link-arrow">→</span>
                            </a>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');

    // Apply current filters after rendering
    filterArticles();
}

function deleteArticle(id) {
    if (!isLoggedIn || isSessionExpired()) {
        showMessage('error', 'Session expired. Please log in again.');
        logout();
        return;
    }

    if (confirm('Are you sure you want to delete this article?')) {
        const articleCard = document.querySelector(`[data-id="${id}"]`);
        if (articleCard) {
            articleCard.classList.add('being-deleted');
        }

        articles = articles.filter(article => article.id !== id);
        localStorage.setItem('articles', JSON.stringify(articles));
        
        setTimeout(() => {
            renderArticles();
            showMessage('success', 'Article deleted successfully!');
        }, 300);
    }
}

// Event listeners
document.getElementById('password').addEventListener('input', function() {
    checkPasswordStrength(this.value);
});

document.getElementById('password').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        loginWithPassword();
    }
});

// Hide scroll indicator when user starts scrolling
window.addEventListener('scroll', function() {
    const scrollIndicator = document.querySelector('.scroll-indicator');
    if (scrollIndicator && window.scrollY > 10) {
        scrollIndicator.classList.add('scroll-hidden');
    }
});

// Initialize everything
document.addEventListener('DOMContentLoaded', function() {
    if (SECURITY_CONFIG.passwordHash) {
        const quickSetup = document.getElementById('quickSetup');
        if (quickSetup) quickSetup.style.display = 'none';
    }

    initializeTagSelection();
    setupFilterControls();
    makeTagsClickable();
    renderArticles();
    updateActiveFiltersDisplay();

    setInterval(() => {
        if (isLoggedIn && isSessionExpired()) {
            logout();
            showMessage('error', 'Session expired due to inactivity.');
        }
    }, 60000);
});