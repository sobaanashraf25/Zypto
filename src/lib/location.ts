import { Geolocation, Position } from '@capacitor/geolocation';
import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';

export const getCurrentLocation = async (): Promise<{ lat: number, lng: number } | null> => {
    try {
        if (Capacitor.isNativePlatform()) {
            let hasPerm = await Geolocation.checkPermissions();
            if (hasPerm.location !== 'granted') {
                hasPerm = await Geolocation.requestPermissions();
                if (hasPerm.location !== 'granted') {
                    toast.error("Location permission denied");
                    return null;
                }
            }
            try {
                const position = await Geolocation.getCurrentPosition({ 
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 10000
                });
                return { lat: position.coords.latitude, lng: position.coords.longitude };
            } catch (err) {
                console.warn("High accuracy location failed, falling back to low accuracy", err);
                const posLow = await Geolocation.getCurrentPosition({
                    enableHighAccuracy: false,
                    timeout: 10000,
                    maximumAge: 10000
                });
                return { lat: posLow.coords.latitude, lng: posLow.coords.longitude };
            }
        } else {
            return new Promise((resolve) => {
                if (!navigator.geolocation) {
                    toast.error("Geolocation not supported by browser");
                    resolve(null);
                    return;
                }
                navigator.geolocation.getCurrentPosition(
                    (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
                    (err) => {
                        console.error('Browser Location error:', err);
                        toast.error("Could not get location");
                        resolve(null);
                    },
                    { enableHighAccuracy: true }
                );
            });
        }
    } catch (e: any) {
        console.error("Geolocation Catch Error:", e);
        return null;
    }
};

export const watchLocation = async (callback: (pos: {lat: number, lng: number}) => void): Promise<string> => {
    if (Capacitor.isNativePlatform()) {
        let hasPerm = await Geolocation.checkPermissions();
        if (hasPerm.location !== 'granted') {
            hasPerm = await Geolocation.requestPermissions();
        }
        if (hasPerm.location === 'granted') {
            return await Geolocation.watchPosition({ enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 }, (position, err) => {
                if (err) console.error("Watch error:", err);
                if (position) callback({ lat: position.coords.latitude, lng: position.coords.longitude });
            });
        }
        return '0';
    } else {
        if (!navigator.geolocation) return '0';
        const id = navigator.geolocation.watchPosition((pos) => {
            callback({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        }, (err) => console.error("Watch error:", err), { enableHighAccuracy: true });
        return id.toString();
    }
};

export const clearWatch = async (id: string) => {
    if (Capacitor.isNativePlatform() && id) {
        try {
            await Geolocation.clearWatch({ id });
        } catch (e) {}
    } else if (id && id !== '0') {
        navigator.geolocation.clearWatch(parseInt(id, 10));
    }
};
