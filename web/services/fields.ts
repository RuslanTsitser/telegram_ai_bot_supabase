/** Меньшее изменение высоты дают панели браузера, а не клавиатура */
const MIN_KEYBOARD_HEIGHT = 120;

const focusedField = () => {
    const element = document.activeElement;
    return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ? element : null;
};

/** Число при нажатии выделяется целиком: новое значение заменяет старое, курсор двигать не нужно. */
const selectNumbersOnFocus = () => {
    let justFocused: EventTarget | null = null;
    const select = (target: EventTarget | null) => {
        if (target instanceof HTMLInputElement && target.type === 'number') target.select();
    };
    document.addEventListener('focusin', e => {
        justFocused = e.target;
        select(e.target);
    });
    // iOS ставит курсор после focus и снимает выделение. Второе нажатие уже двигает курсор.
    document.addEventListener('click', e => {
        if (e.target !== justFocused) return;
        justFocused = null;
        select(e.target);
    });
};

/**
 * Клавиатура на iOS ложится поверх страницы. Пока она открыта, сжимаем экран
 * до видимой части и ставим поле в её середину.
 */
const keepFieldAboveKeyboard = () => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    let fullHeight = viewport.height;
    let width = viewport.width;

    const showField = () => {
        focusedField()?.scrollIntoView({ block: 'center' });
        // Сдвигаться должен только <main>
        window.scrollTo(0, 0);
    };

    viewport.addEventListener('resize', () => {
        // Страницу увеличили пальцами
        if (viewport.scale > 1.01) return;
        if (viewport.width !== width) {
            width = viewport.width;
            fullHeight = 0;
        }
        fullHeight = Math.max(fullHeight, viewport.height);
        const isOpen = fullHeight - viewport.height > MIN_KEYBOARD_HEIGHT && focusedField() !== null;
        root.classList.toggle('keyboard', isOpen);
        if (isOpen) {
            root.style.setProperty('--visible-height', `${viewport.height}px`);
            showField();
        } else {
            root.style.removeProperty('--visible-height');
        }
    });
    // Переход к другому полю размер экрана не меняет
    document.addEventListener('focusin', () => {
        if (root.classList.contains('keyboard')) requestAnimationFrame(showField);
    });
};

export const initFields = () => {
    selectNumbersOnFocus();
    keepFieldAboveKeyboard();
};
