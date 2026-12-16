import React, { useEffect, useRef, useState } from 'react';
import { fetchPhoto } from '../services/api';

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
    const [url, setUrl] = useState<string | null>(null);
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
        if (!visible) return;
        let cancelled = false;
        let objectUrl: string | null = null;
        fetchPhoto(id, type)
            .then(blob => {
                if (cancelled) return;
                objectUrl = URL.createObjectURL(blob);
                setUrl(objectUrl);
            })
            .catch(() => {
                if (!cancelled) setFailed(true);
            });
        return () => {
            cancelled = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [visible, id, type]);

    if (failed) return null;

    return (
        <div ref={containerRef} className={className}>
            {url && <img src={url} alt={alt} />}
        </div>
    );
};
