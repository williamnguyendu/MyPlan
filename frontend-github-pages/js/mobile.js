/**
 * MY PLAN - MOBILE ENHANCEMENTS (Độc lập với code Desktop)
 * - Tự động chuyển trang Thống kê thành Slide kèm dots điều hướng
 * - Tự động cuộn ưu tiên tới cột Ngày hiện tại (Lịch tuần) & Tháng hiện tại (Mục tiêu năm)
 */

(function () {
  const MOBILE_BREAKPOINT = 768;

  function isMobileView() {
    return window.innerWidth <= MOBILE_BREAKPOINT;
  }

  /**
   * 1. Tự động cuộn bảng Lịch tuần / Mục tiêu năm vào đúng cột Hôm nay / Tháng này
   */
  function scrollToCurrentColumn(wrapperSelector) {
    if (!isMobileView()) return;
    const wrapper = document.querySelector(wrapperSelector);
    if (!wrapper) return;

    const todayTh = wrapper.querySelector('thead th.today-col');
    const stickyCol = wrapper.querySelector('thead th.group-col-header');
    if (!todayTh) return;

    const stickyWidth = stickyCol ? stickyCol.offsetWidth : 0;
    const targetLeft = Math.max(0, todayTh.offsetLeft - stickyWidth - 4);
    wrapper.scrollTo({ left: targetLeft, behavior: 'smooth' });
  }

  /**
   * 2. Chuyển các .panel-card trong #pageStats thành Slide Carousel kèm chấm chỉ báo
   */
  function setupStatsMobileSlider() {
    const pageStats = document.getElementById('pageStats');
    if (!pageStats) return;

    let slider = document.getElementById('mobileStatsSlider');
    let dots = document.getElementById('mobileStatsDots');

    if (isMobileView()) {
      if (!slider) {
        const cards = Array.from(pageStats.querySelectorAll(':scope > .panel-card'));
        if (cards.length < 2) return;

        slider = document.createElement('div');
        slider.id = 'mobileStatsSlider';
        slider.className = 'mobile-stats-slider';

        dots = document.createElement('div');
        dots.id = 'mobileStatsDots';
        dots.className = 'mobile-stats-dots';

        pageStats.appendChild(slider);
        pageStats.appendChild(dots);

        cards.forEach((card, idx) => {
          slider.appendChild(card);

          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'mobile-stat-dot' + (idx === 0 ? ' active' : '');
          dot.setAttribute('aria-label', 'Slide ' + (idx + 1));
          dot.addEventListener('click', () => {
            slider.scrollTo({ left: slider.clientWidth * idx, behavior: 'smooth' });
          });
          dots.appendChild(dot);
        });

        let scrollTick = null;
        slider.addEventListener('scroll', () => {
          clearTimeout(scrollTick);
          scrollTick = setTimeout(() => {
            const activeIdx = Math.round(slider.scrollLeft / Math.max(1, slider.clientWidth));
            dots.querySelectorAll('.mobile-stat-dot').forEach((d, i) => {
              d.classList.toggle('active', i === activeIdx);
            });
          }, 60);
        });
      }
    } else if (slider) {
      // Khi mở rộng về màn hình Desktop, trả các .panel-card về vị trí gốc
      const cards = Array.from(slider.querySelectorAll(':scope > .panel-card'));
      cards.forEach((card) => pageStats.appendChild(card));
      slider.remove();
      if (dots) dots.remove();
    }
  }

  /**
   * 3. Lắng nghe render bảng để tự động cuộn ưu tiên Ngày/Tháng hiện tại
   */
  function observeTableRenders() {
    const weekHead = document.getElementById('weekTableHead');
    if (weekHead) {
      new MutationObserver(() => {
        setTimeout(() => scrollToCurrentColumn('#weekCalendarWrapper'), 120);
      }).observe(weekHead, { childList: true });
    }

    const goalsHead = document.getElementById('goalsMatrixHead');
    if (goalsHead) {
      new MutationObserver(() => {
        setTimeout(() => scrollToCurrentColumn('#pageGoals .calendar-table-wrapper'), 120);
      }).observe(goalsHead, { childList: true });
    }
  }

  function initMobileEnhancements() {
    setupStatsMobileSlider();
    observeTableRenders();

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const page = btn.dataset.page;
        if (page === 'calendar') {
          setTimeout(() => scrollToCurrentColumn('#weekCalendarWrapper'), 180);
        } else if (page === 'goals') {
          setTimeout(() => scrollToCurrentColumn('#pageGoals .calendar-table-wrapper'), 180);
        } else if (page === 'stats') {
          setTimeout(setupStatsMobileSlider, 120);
        }
      });
    });

    window.addEventListener('resize', () => {
      setupStatsMobileSlider();
    });
  }

  document.addEventListener('DOMContentLoaded', initMobileEnhancements);
})();