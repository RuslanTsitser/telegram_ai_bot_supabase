import React, { useContext, useId, useState } from 'react';
import { Button } from '@telegram-apps/telegram-ui';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { Ingredient } from '../types';
import { NUTRIENTS } from '../utils/ingredients';

type Nutrient = typeof NUTRIENTS[number];
type Product = Pick<Ingredient, 'name' | Nutrient> & { raw_ratio?: number | null };

const MAX_CALORIES = 900;

interface ProductEditorProps {
    product: Product;
    busy?: boolean;
    onSave: (values: Pick<Ingredient, 'name' | Nutrient>) => void;
    canDelete?: boolean;
    onDelete?: () => void;
}

/**
 * Название и пищевая ценность продукта на 100 г. Если известен вес до готовки,
 * значения показаны для сухого или сырого продукта, как на упаковке.
 */
export const ProductEditor: React.FC<ProductEditorProps> = ({ product, busy, onSave, canDelete = true, onDelete }) => {
    const { t } = useContext(LocalizationContext);
    const id = useId();
    const ratio = product.raw_ratio || 1;
    const [name, setName] = useState(product.name);
    const [values, setValues] = useState(() => Object.fromEntries(
        NUTRIENTS.map(key => [key, String(Math.round(product[key] / ratio * 10) / 10)]),
    ) as Record<Nutrient, string>);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        // Форма стоит внутри экрана с другими формами
        e.stopPropagation();
        onSave({
            name: name.trim(),
            ...Object.fromEntries(NUTRIENTS.map(key => [key, Number(values[key]) * ratio])) as Record<Nutrient, number>,
        });
    };

    return (
        <form className="product-editor" onSubmit={handleSubmit}>
            <label htmlFor={`${id}-name`}>{t('productName')}</label>
            <input
                id={`${id}-name`} className="field" required maxLength={100} pattern=".*[\p{L}\p{N}].*"
                value={name} disabled={busy} onChange={e => setName(e.target.value)}
            />
            <p className="hint">{t(product.raw_ratio ? 'per100Raw' : 'per100Cooked')}</p>
            {NUTRIENTS.map(key => (
                <React.Fragment key={key}>
                    <label htmlFor={`${id}-${key}`}>{t(key)}, {t(key === 'calories' ? 'kcal' : 'g')}</label>
                    <input
                        id={`${id}-${key}`} className="field" type="number" inputMode="decimal" required
                        min="0" max={key === 'calories' ? MAX_CALORIES : 100} step="any"
                        value={values[key]} disabled={busy}
                        onChange={e => setValues(prev => ({ ...prev, [key]: e.target.value }))}
                    />
                </React.Fragment>
            ))}
            <Button type="submit" size="m" mode="bezeled" stretched loading={busy} disabled={busy}>{t('done')}</Button>
            {onDelete && (
                <Button
                    type="button" size="m" mode="plain" stretched className="delete"
                    disabled={busy || !canDelete} onClick={onDelete}
                >
                    {t('delete')}
                </Button>
            )}
        </form>
    );
};
