import React, { useEffect, useRef, useState } from 'react';
import { getCachedPhoto, loadPhoto } from '../services/photoCache';

interface PhotoProps {
    id: string;
    type: 'food' | 'activity';
    alt: string;
    className: string;
}

// Фото загружается с подписью Telegram, поэтому обычный <img src> не подходит.
// Запрос уходит, только когда карточка появляется на экране.
export const Photo: React.FC<PhotoProps> = ({ id, type, alt, className }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [visible, setVisible] = useState(false);
    const [url, setUrl] = useState(() => getCachedPhoto(id, type));
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const element = containerRef.current;
        if (!element) return;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                setVisible(true);
                observer.disconnect();
            }
        }, { root: element.closest('main'), rootMargin: '200px' });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!visible || url) return;
        let cancelled = false;
        loadPhoto(id, type)
            .then(loaded => { if (!cancelled) setUrl(loaded); })
            .catch(() => { if (!cancelled) setFailed(true); });
        return () => { cancelled = true; };
    }, [visible, url, id, type]);

    if (failed) return null;

    return (
        <div ref={containerRef} className={className}>
            {url && <img src={url} alt={alt} />}
        </div>
    );
};
