import React, { useState, useEffect, useRef } from 'react';
import Card from '../../ui/Card';
import HeroBanner from '../../ui/HeroBanner';
import { Play, Pause, SkipBack, SkipForward, Loader, RefreshCw } from 'lucide-react';
import { useAudio } from '../../../services/GlobalAudioContext';
import WaveVisualizer from './WaveVisualizer';
import TrackCard from './TrackCard';
import GlobalShimmer from '../../ui/GlobalShimmer';
import '../../ui/shimmer.css';

const EmptyState = ({ onBack, error, onRetry, isRetrying }) => (
    <div>
        <HeroBanner
            title="Sleep & Recovery"
            label="AUDIO SESSIONS"
            onBack={onBack}
            backText="Back to Protocol"
            badge="0 Tracks"
        />
        
        <div className="animate-slide-up" style={{ animationDelay: '0.1s' }}>
            <Card style={{
                textAlign: 'center',
                padding: '60px 24px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#ffffff',
                border: '1px solid var(--color-border)',
                boxShadow: 'var(--shadow-card)',
                borderRadius: '24px',
            }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                    <div style={{
                        width: '80px',
                        height: '80px',
                        background: 'rgba(26,61,24, 0.08)',
                        border: '1px solid rgba(26,61,24, 0.12)',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '24px',
                        color: '#1a3d18'
                    }}>
                        <Play size={32} style={{ marginLeft: '4px', opacity: 0.6 }} />
                    </div>
                    <h2 style={{ 
                        fontFamily: 'var(--font-heading)', 
                        color: '#1a3d18', 
                        marginBottom: '12px', 
                        fontWeight: 600,
                        fontSize: '1.25rem' 
                    }}>{error ? 'Could Not Load Sessions' : 'No Audio Sessions Available'}</h2>
                    <p style={{
                        fontFamily: 'var(--font-body)',
                        color: '#3f6437',
                        opacity: 0.7,
                        maxWidth: '260px',
                        lineHeight: 1.6,
                        fontSize: '0.95rem',
                        fontWeight: 400
                    }}>
                        {error
                            ? "We Couldn't Load Your Sessions. Please Try Again."
                            : 'Your Relaxation Sessions Will Appear Here Once They Are Added. Please Check Back Later.'}
                    </p>
                    {error && (
                        <button
                            type="button"
                            onClick={onRetry}
                            disabled={isRetrying}
                            className="btn-primary"
                            style={{ width: 'auto', margin: '20px auto 0', padding: '10px 22px', fontSize: '0.9rem' }}
                        >
                            <RefreshCw size={15} /> {isRetrying ? 'Trying…' : 'Try Again'}
                        </button>
                    )}
                </div>
            </Card>
        </div>
    </div>
);

const RelaxationPlayer = ({ onBack, mockPlaylist = null }) => {
    const audioContext = useAudio();
    const {
        isPlaying,
        currentTrack,
        currentTime,
        duration,
        isLoading,
        audioError,
        playTrack,
        stop,
        seek,
        refreshPlaylist,
        playlist: contextPlaylist
    } = audioContext;

    const playlist = (contextPlaylist && contextPlaylist.length > 0) ? contextPlaylist : (mockPlaylist || []);
    // Only treat a load failure as an error when there are no tracks to play —
    // a failed background refresh shouldn't lock an already-loaded player
    const error = playlist.length === 0 ? audioError : null;
    const [isRetrying, setIsRetrying] = useState(false);

    const handleRetry = async () => {
        setIsRetrying(true);
        try {
            await refreshPlaylist();
        } finally {
            setIsRetrying(false);
        }
    };

    const [localTrackIndex, setLocalTrackIndex] = useState(0);
    const carouselRef = useRef(null);

    // Quietly check for new sessions each time the player opens
    const refreshRef = useRef(refreshPlaylist);
    useEffect(() => {
        refreshRef.current = refreshPlaylist;
    });
    useEffect(() => {
        refreshRef.current();
    }, []);

    // Follow the track that is actually playing (e.g. when coming back to this screen)
    const playingIndex = currentTrack ? playlist.findIndex(t => t.src === currentTrack.src) : -1;
    const [syncedIndex, setSyncedIndex] = useState(-1);
    if (playingIndex !== syncedIndex) {
        setSyncedIndex(playingIndex);
        if (playingIndex !== -1) setLocalTrackIndex(playingIndex);
    }

    // Slide the chosen card to the middle of the row. Only the row scrolls sideways;
    // the page itself stays where it is (scrollIntoView used to jump the whole page).
    useEffect(() => {
        const row = carouselRef.current;
        const activeCard = row?.children[localTrackIndex];
        if (!activeCard) return undefined;
        const timeoutId = setTimeout(() => {
            const left = activeCard.offsetLeft - (row.clientWidth - activeCard.offsetWidth) / 2;
            row.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
        }, 100);
        return () => clearTimeout(timeoutId);
    }, [localTrackIndex]);

    const trackCountLabel = `${playlist.length} Track${playlist.length === 1 ? '' : 's'}`;

    const activeTrack = (playlist && playlist.length > 0) ? playlist[localTrackIndex] : null;

    const handleTogglePlay = () => {
        if (!activeTrack) return;
        playTrack(activeTrack);
    };

    const handleNext = () => {
        if (!playlist || playlist.length === 0) return;
        const nextIndex = (localTrackIndex + 1) % playlist.length;
        setLocalTrackIndex(nextIndex);
        if (playlist[nextIndex]) playTrack(playlist[nextIndex]);
    };

    const handlePrev = () => {
        if (!playlist || playlist.length === 0) return;
        const prevIndex = (localTrackIndex - 1 + playlist.length) % playlist.length;
        setLocalTrackIndex(prevIndex);
        if (playlist[prevIndex]) playTrack(playlist[prevIndex]);
    };

    const handleSelectTrack = (idx) => {
        setLocalTrackIndex(idx);
        if (playlist[idx]) playTrack(playlist[idx]);
    };

    const formatTime = (time) => {
        const t = parseFloat(time);
        if (isNaN(t) || t === Infinity) return "0:00";
        const minutes = Math.floor(t / 60);
        const seconds = Math.floor(t % 60);
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    };

    const handleProgressChange = (e) => {
        const newTime = (parseFloat(e.target.value) / 100) * duration;
        seek(newTime);
    };

    const handleBack = () => {
        stop();
        onBack();
    };

    const progressPercent = duration ? (currentTime / duration) * 100 : 0;

    // Match by audio link only — tracks may have no id/title, and undefined === undefined
    // would mark the wrong track as playing (same rule as playTrack in GlobalAudioContext)
    const isThisTrackPlaying = isPlaying && !!currentTrack && !!activeTrack &&
        (currentTrack.src || currentTrack.url) === (activeTrack.src || activeTrack.url);

    // If loading AND no playlist, we still want to show the frame + hero top bar
    const isActuallyLoading = isLoading && (!playlist || playlist.length === 0);

    if (!isLoading && (!playlist || !Array.isArray(playlist) || playlist.length === 0)) {
        return <EmptyState onBack={onBack} error={error} onRetry={handleRetry} isRetrying={isRetrying} />;
    }

    return (
        <div>
            <HeroBanner
                title="Sleep & Recovery"
                label="AUDIO SESSIONS"
                onBack={handleBack}
                backText="Back to Protocol"
                badge={isActuallyLoading ? "--" : trackCountLabel}
            />

            <div className="animate-slide-up" style={{ animationDelay: '0.1s' }}>
                <Card style={{
                    textAlign: 'center',
                    padding: '0 0 16px',
                    minHeight: '580px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    position: 'relative',
                    overflow: 'hidden',
                    background: '#ffffff',
                    border: '1px solid var(--color-border)',
                    boxShadow: 'var(--shadow-card)',
                    borderRadius: '24px'
                }}>

                    {isActuallyLoading ? (
                        <div style={{ width: '100%', padding: '20px' }}>
                            <GlobalShimmer type="greeting" style={{ height: '220px', borderRadius: '30px', margin: '0 auto 20px' }} />
                            <GlobalShimmer type="row" count={1} style={{ width: '60%', margin: '0 auto 8px' }} />
                            <GlobalShimmer type="row" count={1} style={{ width: '40%', margin: '0 auto 20px' }} />
                            <GlobalShimmer type="card" count={2} />
                        </div>
                    ) : (
                        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            {/* Wave Visualizer */}
                            <WaveVisualizer isPlaying={isThisTrackPlaying} />

                            {/* Now Playing Info */}
                            <div style={{ textAlign: 'center', padding: '16px 24px 6px', width: '100%' }}>
                                <h2 style={{
                                    fontFamily: 'var(--font-heading)',
                                    fontSize: '1.4rem',
                                    fontWeight: 600,
                                    color: '#1a3d18',
                                    lineHeight: 1.25,
                                    // Long names wrap onto a second line instead of being cut off
                                    display: '-webkit-box',
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: 'vertical',
                                    overflow: 'hidden',
                                    overflowWrap: 'anywhere',
                                    marginBottom: '4px'
                                }}>
                                    {activeTrack?.title || "No Title"}
                                </h2>
                                <div style={{
                                    fontFamily: 'var(--font-body)',
                                    fontSize: '11px',
                                    color: '#b45309',
                                    fontWeight: 600,
                                    letterSpacing: '0.1em',
                                    textTransform: 'uppercase',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    opacity: 0.7
                                }}>
                                    <div style={{ width: '20px', height: '1px', background: 'rgba(26,61,24, 0.15)' }} />
                                    {activeTrack?.subtitle || "Curiya Wellness"}
                                    <div style={{ width: '20px', height: '1px', background: 'rgba(26,61,24, 0.15)' }} />
                                </div>
                            </div>

                            {/* Progress Group */}
                            <div style={{ width: '100%', padding: '20px 26px 8px', opacity: isLoading ? 0.5 : 1 }}>
                                <div style={{ 
                                    width: '100%', 
                                    height: '4px', 
                                    background: 'rgba(26,61,24, 0.08)', 
                                    borderRadius: '4px', 
                                    position: 'relative', 
                                    cursor: 'pointer' 
                                }}>
                                    <input
                                        type="range"
                                        min="0"
                                        max="100"
                                        value={progressPercent}
                                        onChange={handleProgressChange}
                                        disabled={isLoading || !!error}
                                        aria-label="Track Position"
                                        aria-valuetext={`${formatTime(currentTime)} of ${activeTrack?.duration_label || formatTime(duration)}`}
                                        style={{
                                            position: 'absolute',
                                            // A taller invisible strip so the thin bar is easy to tap
                                            top: '-12px',
                                            left: 0,
                                            width: '100%',
                                            height: '28px',
                                            margin: 0,
                                            opacity: 0,
                                            cursor: 'pointer',
                                            zIndex: 5
                                        }}
                                    />
                                    <div style={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        bottom: 0,
                                        width: `${progressPercent}%`,
                                        background: 'linear-gradient(90deg, #e8a23a, #d97706)',
                                        borderRadius: '4px'
                                    }}>
                                        <div style={{
                                            position: 'absolute',
                                            right: '-6px',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            width: '12px',
                                            height: '12px',
                                            borderRadius: '50%',
                                            background: '#fff',
                                            border: '3px solid #d97706',
                                            boxShadow: '0 2px 6px rgba(0,0,0,0.1)'
                                        }} />
                                    </div>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#3f6437', fontWeight: 600, marginTop: '12px', opacity: 0.8 }}>
                                    <span>{formatTime(currentTime)}</span>
                                    <span>{activeTrack?.duration_label || formatTime(duration)}</span>
                                </div>
                            </div>

                            {/* Controls */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '32px', padding: '16px 24px 20px' }}>
                                <button
                                    type="button"
                                    onClick={handlePrev}
                                    disabled={isLoading}
                                    aria-label="Previous Track"
                                    style={{
                                        background: 'rgba(26,61,24, 0.05)',
                                        border: '1px solid rgba(26,61,24, 0.08)',
                                        color: '#1a3d18',
                                        width: '44px',
                                        height: '44px',
                                        borderRadius: '50%',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        transition: 'all 0.2s'
                                    }}
                                >
                                    <SkipBack size={20} fill="#1a3d18" />
                                </button>

                                <button
                                    type="button"
                                    onClick={handleTogglePlay}
                                    disabled={isLoading || !!error}
                                    aria-label={isThisTrackPlaying ? 'Pause' : 'Play'}
                                    style={{
                                        width: '68px',
                                        height: '68px',
                                        borderRadius: '50%',
                                        background: 'linear-gradient(180deg, var(--color-btn-top) 0%, var(--color-btn-bottom) 100%)',
                                        color: '#fff',
                                        border: 'none',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        boxShadow: '0 8px 24px rgba(63,100,55, 0.30)',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s'
                                    }}
                                >
                                    {isLoading ? (
                                        <Loader size={26} className="animate-spin" />
                                    ) : (
                                        isThisTrackPlaying ? <Pause size={28} fill="white" /> : <Play size={28} fill="white" style={{ marginLeft: '4px' }} />
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={handleNext}
                                    disabled={isLoading}
                                    aria-label="Next Track"
                                    style={{
                                        background: 'rgba(26,61,24, 0.05)',
                                        border: '1px solid rgba(26,61,24, 0.08)',
                                        color: '#1a3d18',
                                        width: '44px',
                                        height: '44px',
                                        borderRadius: '50%',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        transition: 'all 0.2s'
                                    }}
                                >
                                    <SkipForward size={20} fill="#1a3d18" />
                                </button>
                            </div>

                            <div style={{ margin: '8px 22px 0', height: '1px', width: 'calc(100% - 44px)', background: 'linear-gradient(90deg, transparent, rgba(26,61,24, 0.1), transparent)' }} />

                            {/* Tracks Carousel */}
                            <div style={{ width: '100%', marginTop: 'auto', paddingBottom: '16px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '16px 24px 8px', alignItems: 'center' }}>
                                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#1a3d18', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Up Next</span>
                                    <span style={{ 
                                        fontSize: '10px', 
                                        padding: '4px 10px', 
                                        background: 'rgba(26,61,24, 0.06)', 
                                        border: '1px solid rgba(26,61,24, 0.1)',
                                        borderRadius: '12px', 
                                        color: '#1a3d18', 
                                        fontWeight: 600 
                                    }}>
                                        {trackCountLabel}
                                    </span>
                                </div>

                                <div
                                    ref={carouselRef}
                                    style={{
                                        position: 'relative',
                                        display: 'flex',
                                        gap: '18px',
                                        overflowX: 'auto',
                                        padding: '24px 24px 20px',
                                        scrollbarWidth: 'none',
                                        msOverflowStyle: 'none',
                                        scrollSnapType: 'x mandatory'
                                    }}
                                >
                                    {playlist.map((track, idx) => (
                                        <div key={idx} style={{ scrollSnapAlign: 'center' }}>
                                            <TrackCard
                                                track={track}
                                                index={idx}
                                                isActive={localTrackIndex === idx}
                                                isPlaying={isPlaying && currentTrack?.src === track.src}
                                                onClick={() => handleSelectTrack(idx)}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </Card >
            </div>

            <style>{`
                @keyframes bm { from{transform:translate(0,0) scale(1)} to{transform:translate(40px,30px) scale(1.1)} }
                ::-webkit-scrollbar { display: none; }
            `}</style>
        </div>
    );
};

export default RelaxationPlayer;
