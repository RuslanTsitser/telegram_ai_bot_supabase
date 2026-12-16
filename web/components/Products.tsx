import React, { useContext, useState } from 'react';
import { Cell, IconButton, List, Placeholder, Section } from '@telegram-apps/telegram-ui';
import { useAnalytics } from '../analytics/AnalyticsContext';
import { LocalizationContext } from '../i18n/LocalizationContext';
import { deleteUserProduct, fetchUserProducts, updateUserProduct } from '../services/api';
import { confirmAction, haptic } from '../services/telegram';
import { useCached } from '../services/useCached';
import { UserProduct } from '../types';
import { formatNumber } from '../utils/format';
import { formatMacros } from '../utils/ingredients';
import { ErrorMessage, Loader } from './common';
import { DeleteIcon } from './icons';
import { ProductEditor } from './ProductEditor';

const SEARCH_FROM = 8;

/** Личная база продуктов. */
export const Products: React.FC = () => {
    const { t, language } = useContext(LocalizationContext);
    const { logEvent } = useAnalytics();
    const { data: products, error: loadError, update } = useCached('products', fetchUserProducts);
    const [openId, setOpenId] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);

    if (loadError) return <ErrorMessage message={loadError} />;
    if (!products) return <Loader />;
    if (products.length === 0) return <Placeholder header={t('noProducts')} description={t('noProductsHint')} />;

    const run = async (action: () => Promise<void>) => {
        setBusy(true);
        setActionError(null);
        try {
            await action();
            haptic('success');
        } catch (err) {
            haptic('error');
            setActionError(err instanceof Error ? err.message : t('unknownError'));
        } finally {
            setBusy(false);
        }
    };

    const save = (product: UserProduct) => run(async () => {
        const saved = await updateUserProduct(product);
        update(prev => prev.map(p => p.id === saved.id ? saved : p));
        setOpenId(null);
        logEvent('product_edited', { product_id: saved.id });
    });

    const remove = async (product: UserProduct) => {
        if (!await confirmAction(`${t('deleteProductConfirm')}\n${product.name}`)) return;
        await run(async () => {
            await deleteUserProduct(product.id);
            update(prev => prev.filter(p => p.id !== product.id));
            logEvent('product_deleted', { product_id: product.id });
        });
    };

    const search = query.trim().toLowerCase();
    const found = products
        .filter(p => p.name.toLowerCase().includes(search))
        .sort((a, b) => a.name.localeCompare(b.name, language));

    return (
        <List>
            <Section header={t('products')} footer={t('productsHint')}>
                {products.length >= SEARCH_FROM && (
                    <div className="add-product">
                        <input
                            className="field start" type="search" enterKeyHint="search"
                            aria-label={t('searchProduct')} placeholder={t('searchProduct')}
                            value={query} onChange={e => setQuery(e.target.value)}
                        />
                    </div>
                )}
                {found.map(product => (
                    <React.Fragment key={product.id}>
                        <Cell
                            multiline
                            subtitle={[
                                `${t('per100')}: ${formatNumber(product.calories, language)} ${t('kcal')}`,
                                formatMacros(product, 100, t('macrosShort'), language),
                                product.verified && t('verifiedProduct'),
                            ].filter(Boolean).join(' · ')}
                            after={
                                <IconButton
                                    mode="plain" size="m" className="delete" disabled={busy}
                                    aria-label={`${t('delete')}: ${product.name}`} onClick={() => remove(product)}
                                >
                                    <DeleteIcon />
                                </IconButton>
                            }
                        >
                            <button
                                type="button" className="name-button" disabled={busy}
                                aria-expanded={openId === product.id} aria-label={`${t('editProduct')}: ${product.name}`}
                                onClick={() => setOpenId(openId === product.id ? null : product.id)}
                            >
                                {product.name}
                            </button>
                        </Cell>
                        {openId === product.id && (
                            <ProductEditor product={product} busy={busy} onSave={values => save({ ...product, ...values })} />
                        )}
                    </React.Fragment>
                ))}
            </Section>
            {actionError && <p className="error" role="alert">{actionError}</p>}
        </List>
    );
};
