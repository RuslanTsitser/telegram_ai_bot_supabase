import React, { useContext, useEffect, useRef, useState } from 'react';
import { Button, Cell, IconButton, Section } from '@telegram-apps/telegram-ui';
import { useAnalytics } from '../analytics/AnalyticsContext';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { estimateIngredients, saveIngredients } from '../services/api';
import { haptic } from '../services/telegram';
import { Analysis, Ingredient } from '../types';
import { formatNumber } from '../utils/format';
import { formatMacros, getIngredients, NUTRIENTS, sumIngredients } from '../utils/ingredients';
import { DeleteIcon } from './icons';
import { ProductEditor } from './ProductEditor';

interface FoodDetailsProps {
    item: Analysis;
    onSaved: (item: Analysis) => void;
    onChanged: (isChanged: boolean) => void;
}

interface DraftItem extends Ingredient {
    key: number;
}

/** Пищевая ценность записи и правка состава. */
export const FoodDetails: React.FC<FoodDetailsProps> = ({ item, onSaved, onChanged }) => {
    const { t, language } = useContext(LocalizationContext);
    const { logEvent } = useAnalytics();
    const nextKey = useRef(0);
    const withKeys = (ingredients: Ingredient[]): DraftItem[] =>
        ingredients.map(ingredient => ({ ...ingredient, key: nextKey.current++ }));

    const [draft, setDraft] = useState(() => withKeys(getIngredients(item)));
    const [name, setName] = useState(item.description);
    const [newText, setNewText] = useState('');
    const [openKey, setOpenKey] = useState<number | null>(null);
    const [busy, setBusy] = useState<'add' | 'save' | null>(null);
    const [isChanged, setIsChanged] = useState(false);
    const [productsChanged, setProductsChanged] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => onChanged(isChanged), [isChanged, onChanged]);

    const totals = isChanged ? sumIngredients(draft) : item;
    const isValid = name.trim() !== '' && draft.length > 0 && draft.every(i => i.mass > 0);

    const change = (next: DraftItem[]) => {
        setDraft(next);
        setIsChanged(true);
    };

    const run = async (kind: 'add' | 'save', action: () => Promise<void>) => {
        setBusy(kind);
        setError(null);
        try {
            await action();
            haptic('success');
        } catch (err) {
            haptic('error');
            setError(err instanceof Error ? err.message : t('unknownError'));
        } finally {
            setBusy(null);
        }
    };

    const add = (e: React.FormEvent) => {
        e.preventDefault();
        const text = newText.trim();
        if (!text || busy) return;
        run('add', async () => {
            const found = await estimateIngredients(text);
            if (found.length === 0) throw new Error(t('productNotFound'));
            setDraft(prev => [...prev, ...withKeys(found)]);
            setIsChanged(true);
            setProductsChanged(true);
            setNewText('');
        });
    };

    const save = () => run('save', async () => {
        const saved = await saveIngredients(item.id, name.trim(), draft.map(({ key, ...ingredient }) => ingredient));
        setDraft(withKeys(getIngredients(saved)));
        setName(saved.description);
        setIsChanged(false);
        setOpenKey(null);
        setProductsChanged(false);
        logEvent('analysis_edited', { analysis_id: item.id });
        onSaved(saved);
    });

    return (
        <>
            <Section header={t('ingredients')} footer={t('ingredientsHint')}>
                {productsChanged && (
                    <Cell
                        Component="label"
                        after={
                            <input
                                className="field" maxLength={300} value={name} disabled={busy !== null}
                                onChange={e => setName(e.target.value)}
                            />
                        }
                    >
                        {t('dishName')}
                    </Cell>
                )}
                {draft.map(ingredient => (
                    <React.Fragment key={ingredient.key}>
                        <Cell
                            multiline
                            subtitle={[
                                `${formatNumber(ingredient.calories * ingredient.mass / 100, language)} ${t('kcal')}`,
                                formatMacros(ingredient, ingredient.mass, t('macrosShort'), language),
                                ingredient.raw_ratio
                                    && `${t('beforeCooking')} ${formatNumber(ingredient.mass * ingredient.raw_ratio, language)} ${t('g')}`,
                                ingredient.verified && t('verifiedProduct'),
                            ].filter(Boolean).join(' · ')}
                            after={
                                <div className="controls tight">
                                    <label className="mass">
                                        <input
                                            className="field" type="number" inputMode="decimal" min="1" max="10000" step="any"
                                            aria-label={`${t('mass')}: ${ingredient.name}`} disabled={busy !== null}
                                            value={ingredient.mass || ''}
                                            onChange={e => change(draft.map(i =>
                                                i.key === ingredient.key ? { ...i, mass: Math.max(Number(e.target.value), 0) } : i))}
                                        />
                                        {t('g')}
                                    </label>
                                    <IconButton
                                        mode="plain" size="m" className="delete"
                                        disabled={busy !== null || draft.length === 1}
                                        aria-label={`${t('delete')}: ${ingredient.name}`}
                                        onClick={() => {
                                            change(draft.filter(i => i.key !== ingredient.key));
                                            setProductsChanged(true);
                                        }}
                                    >
                                        <DeleteIcon />
                                    </IconButton>
                                </div>
                            }
                        >
                            <button
                                type="button" className="name-button" disabled={busy !== null}
                                aria-expanded={openKey === ingredient.key} aria-label={`${t('editProduct')}: ${ingredient.name}`}
                                onClick={() => setOpenKey(openKey === ingredient.key ? null : ingredient.key)}
                            >
                                {ingredient.name}
                            </button>
                        </Cell>
                        {openKey === ingredient.key && (
                            <ProductEditor
                                product={ingredient}
                                onSave={values => {
                                    change(draft.map(i => i.key === ingredient.key
                                        ? { ...i, ...values, verified: true, edited: true } : i));
                                    setOpenKey(null);
                                }}
                            />
                        )}
                    </React.Fragment>
                ))}
                <form className="add-product" onSubmit={add}>
                    <input
                        className="field start" maxLength={200} enterKeyHint="done"
                        aria-label={t('addProduct')} placeholder={t('addProductExample')}
                        value={newText} disabled={busy !== null} onChange={e => setNewText(e.target.value)}
                    />
                    <Button
                        type="submit" size="s" mode="bezeled"
                        loading={busy === 'add'} disabled={busy !== null || !newText.trim()}
                    >
                        {t('add')}
                    </Button>
                </form>
            </Section>
            {error && <p className="error" role="alert">{error}</p>}
            {isChanged && (
                <div className="save">
                    <Button size="l" stretched loading={busy === 'save'} disabled={busy !== null || !isValid} onClick={save}>
                        {t('save')}
                    </Button>
                </div>
            )}
            <Section header={t('nutrition')}>
                {NUTRIENTS.filter(key => totals[key] != null).map(key => (
                    <Cell
                        key={key}
                        after={key === 'calories'
                            ? `${formatNumber(Number(totals[key]), language)} ${t('kcal')}`
                            : `${formatNumber(Number(totals[key]), language, 1)} ${t('g')}`}
                    >
                        {t(key)}
                    </Cell>
                ))}
                <Cell after={`${formatNumber(Number(totals.mass), language)} ${t('g')}`}>{t('mass')}</Cell>
            </Section>
        </>
    );
};
