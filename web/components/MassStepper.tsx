import React, { useContext, useEffect, useRef } from 'react';
import { IconButton } from '@telegram-apps/telegram-ui';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { haptic } from '../services/telegram';
import { MAX_MASS, MIN_MASS, stepMass } from '../utils/ingredients';
import { MinusIcon, PlusIcon } from './icons';

const HOLD_DELAY = 400;
const REPEAT_SLOW = 110;
const REPEAT_FAST = 50;
/** После стольких повторов удержание ускоряется */
const SPEED_UP_AFTER = 10;

interface MassStepperProps {
    name: string;
    value: number;
    disabled: boolean;
    onChange: (value: number) => void;
}

/** Вес продукта: «− / +» с удержанием, точное число можно ввести. */
export const MassStepper: React.FC<MassStepperProps> = ({ name, value, disabled, onChange }) => {
    const { t } = useContext(LocalizationContext);
    const current = useRef({ value, disabled, onChange });
    current.current = { value, disabled, onChange };
    const timer = useRef<number>();
    const wasHeld = useRef(false);
    const valueBeforeInput = useRef(value);

    const stop = () => window.clearTimeout(timer.current);
    useEffect(() => stop, []);

    const step = (direction: 1 | -1): boolean => {
        const { value: from, disabled: isDisabled, onChange: emit } = current.current;
        const next = stepMass(from, direction);
        if (isDisabled || next === from) return false;
        current.current.value = next;
        emit(next);
        haptic('selection');
        return true;
    };

    const hold = (direction: 1 | -1) => {
        stop();
        wasHeld.current = false;
        let count = 0;
        const repeat = () => {
            wasHeld.current = true;
            if (!step(direction)) return;
            count += 1;
            timer.current = window.setTimeout(repeat, count > SPEED_UP_AFTER ? REPEAT_FAST : REPEAT_SLOW);
        };
        timer.current = window.setTimeout(repeat, HOLD_DELAY);
    };

    const stepButton = (direction: 1 | -1) => (
        <IconButton
            type="button" mode="plain" size="s" className="step"
            aria-label={`${t(direction > 0 ? 'increaseMass' : 'decreaseMass')}: ${name}`}
            disabled={disabled || (direction > 0 ? value >= MAX_MASS : value <= MIN_MASS)}
            onPointerDown={e => { if (e.button === 0) hold(direction); }}
            onPointerUp={stop}
            onPointerCancel={stop}
            onPointerLeave={stop}
            onContextMenu={e => e.preventDefault()}
            onClick={e => {
                // Клик в конце удержания лишний, а у клика с клавиатуры detail = 0
                if (wasHeld.current && e.detail !== 0) return;
                step(direction);
            }}
        >
            {direction > 0 ? <PlusIcon /> : <MinusIcon />}
        </IconButton>
    );

    return (
        <div className="stepper">
            {stepButton(-1)}
            <label className="mass">
                <input
                    className="field" type="number" inputMode="decimal" min={MIN_MASS} max={MAX_MASS} step="any"
                    aria-label={`${t('mass')}: ${name}`} disabled={disabled} value={value || ''}
                    onFocus={() => { valueBeforeInput.current = value; }}
                    onChange={e => onChange(Math.min(Math.max(Number(e.target.value), 0), MAX_MASS))}
                    onBlur={() => { if (!value && valueBeforeInput.current) onChange(valueBeforeInput.current); }}
                />
                {t('g')}
            </label>
            {stepButton(1)}
        </div>
    );
};
