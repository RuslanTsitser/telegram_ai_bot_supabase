import { fetchPhoto } from './api';

type PhotoType = 'food' | 'activity';

const MAX_PHOTOS = 100;
const urls = new Map<string, string>();
const loading = new Map<string, Promise<string>>();

const keyOf = (id: string, type: PhotoType) => `${type}:${id}`;

export const getCachedPhoto = (id: string, type: PhotoType) => urls.get(keyOf(id, type)) ?? null;

/** Загружает фото один раз за сеанс. */
export const loadPhoto = (id: string, type: PhotoType): Promise<string> => {
    const key = keyOf(id, type);
    const cached = urls.get(key);
    if (cached) return Promise.resolve(cached);

    let promise = loading.get(key);
    if (!promise) {
        promise = fetchPhoto(id, type)
            .then(blob => {
                const url = URL.createObjectURL(blob);
                urls.set(key, url);
                if (urls.size > MAX_PHOTOS) {
                    const [oldestKey, oldestUrl] = urls.entries().next().value!;
                    urls.delete(oldestKey);
                    URL.revokeObjectURL(oldestUrl);
                }
                return url;
            })
            .finally(() => loading.delete(key));
        loading.set(key, promise);
    }
    return promise;
};
