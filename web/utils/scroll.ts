// Прокручивается только <main>: страница целиком в Telegram на iOS утаскивает за собой нижнюю панель
const area = () => document.querySelector('main');

export const getScroll = () => area()?.scrollTop ?? 0;

export const scrollToY = (top: number) => area()?.scrollTo(0, top);
