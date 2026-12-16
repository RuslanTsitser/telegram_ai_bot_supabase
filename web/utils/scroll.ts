// Прокручивается только <main>: страница целиком в Telegram на iOS утаскивает за собой нижнюю панель
const area = () => document.querySelector('main');

export const getScroll = () => area()?.scrollTop ?? 0;

// В новых браузерах scrollTo возвращает промис, наружу его не отдаём
export const scrollToY = (top: number): void => {
    area()?.scrollTo(0, top);
};
