document.addEventListener('DOMContentLoaded', () => {
    // --- STATE MANAGEMENT ---
    let releaseNotes = [];
    let activeFilter = 'all';
    let searchQuery = '';

    // --- DOM ELEMENT CACHING ---
    const btnRefresh = document.getElementById('btn-refresh');
    const spinnerIcon = document.getElementById('spinner-icon');
    const searchInput = document.getElementById('search-input');
    const btnClearSearch = document.getElementById('btn-clear-search');
    
    const filterBadges = document.querySelectorAll('.filter-badge');
    const countAll = document.getElementById('count-all');
    const countFeature = document.getElementById('count-feature');
    const countIssue = document.getElementById('count-issue');
    const countDeprecated = document.getElementById('count-deprecated');
    const countAnnouncement = document.getElementById('count-announcement');
    
    const feedContainer = document.getElementById('feed-container');
    const loadingContainer = document.getElementById('loading-container');
    const emptyState = document.getElementById('empty-state');
    const btnResetFilters = document.getElementById('btn-reset-filters');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const btnRetry = document.getElementById('btn-retry');
    
    // Modal Elements
    const tweetModal = document.getElementById('tweet-modal');
    const btnCloseModal = document.getElementById('btn-close-modal');
    const btnCancelTweet = document.getElementById('btn-cancel-tweet');
    const btnPostTweet = document.getElementById('btn-post-tweet');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const charCount = document.getElementById('char-count');
    const charCounter = document.getElementById('char-counter');

    // --- API OPERATIONS ---
    async function fetchReleaseNotes() {
        showLoading(true);
        try {
            const response = await fetch('/api/release-notes');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const result = await response.json();
            
            if (result.status === 'success' || result.status === 'fallback') {
                releaseNotes = result.data;
                updateCounts();
                renderFeed();
                showErrorState(false);
            } else {
                throw new Error(result.message || 'Unknown server error');
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            showErrorState(true, error.message);
        } finally {
            showLoading(false);
        }
    }

    // --- UI VIEW STATE TRANSITIONS ---
    function showLoading(isLoading) {
        if (isLoading) {
            spinnerIcon.classList.add('spinning');
            btnRefresh.disabled = true;
            loadingContainer.style.display = 'grid';
            feedContainer.style.display = 'none';
            emptyState.style.display = 'none';
            errorState.style.display = 'none';
        } else {
            spinnerIcon.classList.remove('spinning');
            btnRefresh.disabled = false;
            loadingContainer.style.display = 'none';
        }
    }

    function showErrorState(show, message = '') {
        if (show) {
            errorState.style.display = 'block';
            feedContainer.style.display = 'none';
            emptyState.style.display = 'none';
            if (message) {
                errorMessage.textContent = `Error details: ${message}. Please verify the backend logs.`;
            }
        } else {
            errorState.style.display = 'none';
        }
    }

    // --- DATA FILTERING AND RENDERING ---
    function updateCounts() {
        const counts = {
            all: releaseNotes.length,
            feature: 0,
            issue: 0,
            deprecated: 0,
            announcement: 0
        };

        releaseNotes.forEach(note => {
            const type = (note.type || '').toLowerCase();
            if (type === 'feature') counts.feature++;
            else if (type === 'issue') counts.issue++;
            else if (type === 'deprecated') counts.deprecated++;
            else counts.announcement++; // Default mapping
        });

        countAll.textContent = counts.all;
        countFeature.textContent = counts.feature;
        countIssue.textContent = counts.issue;
        countDeprecated.textContent = counts.deprecated;
        countAnnouncement.textContent = counts.announcement;
    }

    function renderFeed() {
        // Filter Notes
        const filteredNotes = releaseNotes.filter(note => {
            const matchesCategory = activeFilter === 'all' || 
                (activeFilter === 'feature' && note.type.toLowerCase() === 'feature') ||
                (activeFilter === 'issue' && note.type.toLowerCase() === 'issue') ||
                (activeFilter === 'deprecated' && note.type.toLowerCase() === 'deprecated') ||
                (activeFilter === 'announcement' && !['feature', 'issue', 'deprecated'].includes(note.type.toLowerCase()));
            
            const textToSearch = `${note.type} ${note.date} ${note.text_content}`.toLowerCase();
            const matchesSearch = textToSearch.includes(searchQuery.toLowerCase());

            return matchesCategory && matchesSearch;
        });

        // Toggle Empty State
        if (filteredNotes.length === 0) {
            feedContainer.style.display = 'none';
            emptyState.style.display = 'block';
            return;
        }

        emptyState.style.display = 'none';
        feedContainer.style.display = 'grid';
        feedContainer.innerHTML = '';

        // Render Cards
        filteredNotes.forEach((note, index) => {
            const card = document.createElement('article');
            card.className = 'note-card';
            card.setAttribute('data-type', note.type);
            card.style.animationDelay = `${index * 0.05}s`;

            // Normalize category icon/types for CSS styling
            const typeClass = ['Feature', 'Issue', 'Deprecated'].includes(note.type) ? note.type : 'Announcement';
            card.setAttribute('data-type', typeClass);

            // Card HTML
            card.innerHTML = `
                <div class="card-header">
                    <span class="type-badge">${note.type}</span>
                    <span class="card-date">${note.date}</span>
                </div>
                <div class="card-content">
                    ${note.html_content}
                </div>
                <div class="card-actions">
                    <a href="${note.link}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">
                        <span>Read Docs</span>
                        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                            <polyline points="15 3 21 3 21 9"></polyline>
                            <line x1="10" y1="14" x2="21" y2="3"></line>
                        </svg>
                    </a>
                    <button class="btn btn-tweet btn-prepare-tweet">
                        <svg class="icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        <span>Tweet Update</span>
                    </button>
                `;

            // Attach event listener for Tweet button
            const btnPrepareTweet = card.querySelector('.btn-prepare-tweet');
            btnPrepareTweet.addEventListener('click', () => prepareTweet(note));

            feedContainer.appendChild(card);
        });
    }

    // --- TWEET DRAFTING & OPTIMIZATION ---
    function prepareTweet(note) {
        // Map types to descriptive emojis
        const emojiMap = {
            'Feature': '🚀',
            'Issue': '⚠️',
            'Deprecated': '🛑',
            'Announcement': '📢'
        };
        const emoji = emojiMap[note.type] || '📢';
        
        // Structure the tweet prefix and suffix
        const tweetPrefix = `${emoji} BigQuery ${note.type} (${note.date}): `;
        const tweetSuffix = `\n\nDocs: ${note.link}\n#BigQuery #GoogleCloud`;
        
        // Calculate max description length to stay strictly under 280 characters
        const availableChars = 280 - tweetPrefix.length - tweetSuffix.length;
        
        let description = note.text_content;
        if (description.length > availableChars) {
            description = description.slice(0, availableChars - 3) + '...';
        }
        
        const fullTweetText = `${tweetPrefix}${description}${tweetSuffix}`;
        
        // Populate modal text
        tweetTextarea.value = fullTweetText;
        updateCharCount(fullTweetText.length);
        
        // Open modal
        if (typeof tweetModal.showModal === 'function') {
            tweetModal.showModal();
        } else {
            // Fallback for older browsers
            tweetModal.setAttribute('open', 'true');
        }
    }

    function updateCharCount(count) {
        charCount.textContent = count;
        
        charCounter.className = 'character-counter';
        if (count > 280) {
            charCounter.classList.add('danger');
            btnPostTweet.classList.add('disabled');
        } else if (count > 250) {
            charCounter.classList.add('warning');
            btnPostTweet.classList.remove('disabled');
        } else {
            btnPostTweet.classList.remove('disabled');
        }
        
        // Update tweet link target
        btnPostTweet.href = `https://x.com/intent/tweet?text=${encodeURIComponent(tweetTextarea.value)}`;
    }

    // --- EVENT LISTENERS ---
    
    // Refresh button
    btnRefresh.addEventListener('click', fetchReleaseNotes);
    btnRetry.addEventListener('click', fetchReleaseNotes);

    // Search Box events
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        if (searchQuery.trim() !== '') {
            btnClearSearch.style.display = 'block';
        } else {
            btnClearSearch.style.display = 'none';
        }
        renderFeed();
    });

    btnClearSearch.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        btnClearSearch.style.display = 'none';
        searchInput.focus();
        renderFeed();
    });

    // Reset Filters button (empty state)
    btnResetFilters.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        btnClearSearch.style.display = 'none';
        
        activeFilter = 'all';
        filterBadges.forEach(b => {
            b.classList.remove('active');
            b.setAttribute('aria-checked', 'false');
        });
        document.getElementById('filter-all').classList.add('active');
        document.getElementById('filter-all').setAttribute('aria-checked', 'true');
        
        renderFeed();
    });

    // Category filter badges
    filterBadges.forEach(badge => {
        badge.addEventListener('click', () => {
            // Update active state
            filterBadges.forEach(b => {
                b.classList.remove('active');
                b.setAttribute('aria-checked', 'false');
            });
            badge.classList.add('active');
            badge.setAttribute('aria-checked', 'true');
            
            // Set state and render
            activeFilter = badge.getAttribute('data-filter');
            renderFeed();
        });
    });

    // Tweet text change (dynamic updating of sharing link & counter)
    tweetTextarea.addEventListener('input', (e) => {
        updateCharCount(e.target.value.length);
    });

    // Modal control actions
    function closeModal() {
        if (typeof tweetModal.close === 'function') {
            tweetModal.close();
        } else {
            tweetModal.removeAttribute('open');
        }
    }

    btnCloseModal.addEventListener('click', closeModal);
    btnCancelTweet.addEventListener('click', closeModal);
    
    // Close modal on clicking backdrop
    tweetModal.addEventListener('click', (event) => {
        if (event.target === tweetModal) {
            closeModal();
        }
    });

    // Handle Escape key close natively supported by dialog, but just to update states
    tweetModal.addEventListener('cancel', () => {
        // Standard browser dialog cancel handles closing, no action needed unless we have states
    });

    // Trigger post tweet
    btnPostTweet.addEventListener('click', (e) => {
        if (btnPostTweet.classList.contains('disabled')) {
            e.preventDefault();
            return;
        }
        // Keep modal open or close it when posting
        closeModal();
    });

    // --- INITIALIZATION ---
    fetchReleaseNotes();
});
