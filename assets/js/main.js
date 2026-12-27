document.documentElement.classList.add('js-enabled');

document.addEventListener('DOMContentLoaded', () => {
    // 1. 모바일 메뉴 토글
    const menuBtn = document.querySelector('.mobile-menu-btn');
    const navLinks = document.querySelector('.nav-links');

    if (menuBtn && navLinks) {
        menuBtn.addEventListener('click', () => {
            navLinks.classList.toggle('active');
            const expanded = menuBtn.getAttribute('aria-expanded') === 'true' || false;
            menuBtn.setAttribute('aria-expanded', !expanded);
        });
    }

    // 2. FAQ 아코디언 로직
    const faqItems = document.querySelectorAll('.faq-item');
    faqItems.forEach(item => {
        // Phase F6: Firestore 동적 FAQ(faq-public.js)는 자체 클릭 위임으로 처리
        if (item.closest && item.closest('.faq-list[data-faq-dynamic="true"]')) return;
        const question = item.querySelector('.faq-question');
        if (!question) return;
        question.addEventListener('click', () => {
            const isActive = item.classList.contains('active');
            
            // 다른 열려있는 항목 닫기
            faqItems.forEach(otherItem => {
                otherItem.classList.remove('active');
                otherItem.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
            });

            if (!isActive) {
                item.classList.add('active');
                question.setAttribute('aria-expanded', 'true');
            }
        });
    });

    // 3. V5: Service Selection Logic
    const serviceLinks = document.querySelectorAll('.service-link[data-scope-target]');
    const scopeCards = document.querySelectorAll('.scope-detail-card');

    if (serviceLinks.length > 0 && scopeCards.length > 0) {
        function activateScope(targetId, shouldScroll = true, updateHash = true) {
            // 모든 상태 초기화
            serviceLinks.forEach(link => {
                link.classList.remove('is-active');
                link.removeAttribute('aria-current');
            });
            scopeCards.forEach(card => card.classList.remove('is-active'));

            // 새 타겟 활성화
            const activeLink = document.querySelector(`.service-link[data-scope-target="${targetId}"]`);
            const activeCard = document.getElementById(targetId);

            if (activeLink && activeCard) {
                activeLink.classList.add('is-active');
                activeLink.setAttribute('aria-current', 'true');
                activeCard.classList.add('is-active');
                
                // URL 해시 업데이트
                if (updateHash) {
                    if(window.history.pushState) {
                        window.history.pushState(null, null, '#' + targetId);
                    } else {
                        window.location.hash = targetId;
                    }
                }
                
                // 스크롤 (원할 경우에만)
                if (shouldScroll) {
                    activeCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            } else if (targetId !== 'scope-move-in') {
                // 알 수 없는 ID 방어 코드: 입주청소 강제 활성화
                activateScope('scope-move-in', false, false);
            }
        }

        // 클릭 이벤트 등록
        serviceLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const targetId = link.getAttribute('data-scope-target');
                activateScope(targetId, true, true);
            });
        });

        // 초기 로드 시 해시 파싱 및 뷰 설정
        const currentHash = window.location.hash.substring(1);
        if (currentHash === 'services') {
            activateScope('scope-move-in', false, false);
        } else if (currentHash && document.getElementById(currentHash)) {
            // DOM 그리기 지연이 있을 수 있으니 약간의 timeout을 줍니다.
            setTimeout(() => activateScope(currentHash, true, false), 100);
        } else {
            activateScope('scope-move-in', false, false);
        }
    }
});
