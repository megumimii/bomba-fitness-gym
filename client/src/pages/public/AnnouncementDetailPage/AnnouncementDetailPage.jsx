import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  Image as ImageIcon,
  Megaphone
} from 'lucide-react';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { formatDateTime } from '../../../utils/formatters.js';
import './announcement-detail-page.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

function estimateReadMinutes(text = '') {
  const words = String(text).trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

function getAnnouncementMedia(ann) {
  if (!ann) return [];
  if (Array.isArray(ann.media) && ann.media.length > 0) return ann.media;
  if (ann.imageUrl) return [{ url: ann.imageUrl, type: 'image', mime: 'image/jpeg' }];
  return [];
}

export function AnnouncementDetailPage() {
  const { id } = useParams();
  const [announcement, setAnnouncement] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setLoading(true);
    setNotFound(false);
    setActiveSlide(0);

    Promise.all([
      fetch(`${API_BASE}/announcements/${encodeURIComponent(id)}`).then(async (r) => {
        if (!r.ok) return null;
        const d = await r.json();
        return d.announcement || null;
      }),
      fetch(`${API_BASE}/announcements`)
        .then((r) => (r.ok ? r.json() : { announcements: [] }))
        .then((d) => d.announcements || [])
        .catch(() => [])
    ])
      .then(([detail, list]) => {
        if (!detail) {
          setNotFound(true);
          setAnnouncement(null);
        } else {
          setAnnouncement(detail);
        }
        setRecent(list.filter((item) => item.id !== id).slice(0, 4));
      })
      .finally(() => setLoading(false));
  }, [id]);

  const media = useMemo(() => getAnnouncementMedia(announcement), [announcement]);
  const currentMedia = media[activeSlide] || null;
  const readMins = useMemo(
    () => estimateReadMinutes(`${announcement?.summary || ''} ${announcement?.content || ''}`),
    [announcement]
  );

  const stepSlide = (delta) => {
    if (media.length <= 1) return;
    setActiveSlide((prev) => (prev + delta + media.length) % media.length);
  };

  return (
    <section className="section-block" style={{ borderBottom: 'none' }}>
      <div className="full-wrap">
        <div style={{ marginBottom: '1.5rem' }}>
          <Link to="/announcements" className="text-cta-link">
            <ArrowLeft size={16} /> Back to Announcements
          </Link>
        </div>

        {loading ? (
          <Skeleton type="detail" label="Loading announcement details..." />
        ) : notFound || !announcement ? (
          <EmptyState
            title="Announcement Not Found"
            description="This announcement may have been archived or removed."
          />
        ) : (
          <>
            {/* MAIN FEATURED CONTAINER: CAROUSEL LEFT + TITLE/CONTENT RIGHT + TAGS/INFO FOOTER */}
            <article className="announcement-detail-shell">
              <div className="announcement-detail-grid">
                {/* LEFT: PICTURE / VIDEO CAROUSEL */}
                <div className="announcement-carousel">
                  <div className="announcement-carousel-stage">
                    {currentMedia ? (
                      currentMedia.type === 'video' ? (
                        <video
                          key={currentMedia.url}
                          src={currentMedia.url}
                          controls
                          playsInline
                          preload="metadata"
                          className="announcement-carousel-media"
                        />
                      ) : (
                        <img
                          key={currentMedia.url}
                          src={currentMedia.url}
                          alt={`${announcement.title} — media ${activeSlide + 1}`}
                          className="announcement-carousel-media"
                        />
                      )
                    ) : (
                      <div className="announcement-carousel-fallback">
                        <img
                          src="/assets/bomba-logo.png"
                          alt="Bomba Fitness Gym"
                          style={{ width: '4.5rem', height: '4.5rem', objectFit: 'contain', opacity: 0.7 }}
                        />
                        <span className="meta-line-gold">{announcement.category}</span>
                      </div>
                    )}

                    {media.length > 1 && (
                      <>
                        <button
                          type="button"
                          className="carousel-nav-btn carousel-nav-prev"
                          aria-label="Previous slide"
                          onClick={() => stepSlide(-1)}
                        >
                          <ChevronLeft size={20} />
                        </button>
                        <button
                          type="button"
                          className="carousel-nav-btn carousel-nav-next"
                          aria-label="Next slide"
                          onClick={() => stepSlide(1)}
                        >
                          <ChevronRight size={20} />
                        </button>
                        <div className="carousel-counter font-mono">
                          {activeSlide + 1} / {media.length}
                        </div>
                      </>
                    )}
                  </div>

                  {media.length > 1 && (
                    <div className="announcement-carousel-thumbs" role="tablist" aria-label="Announcement media slides">
                      {media.map((item, idx) => (
                        <button
                          key={`${item.url}-${idx}`}
                          type="button"
                          role="tab"
                          aria-selected={idx === activeSlide}
                          aria-label={`View ${item.type} ${idx + 1}`}
                          className={`carousel-thumb-btn ${idx === activeSlide ? 'active' : ''}`}
                          onClick={() => setActiveSlide(idx)}
                        >
                          {item.type === 'video' ? (
                            <span className="carousel-thumb-video">
                              <Film size={16} />
                            </span>
                          ) : (
                            <img src={item.url} alt="" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* RIGHT: BRAND META, TITLE, SUMMARY & FULL CONTENT */}
                <div className="announcement-detail-body">
                  <div className="announcement-detail-source">
                    <img
                      src="/assets/bomba-logo.png"
                      alt=""
                      aria-hidden="true"
                      className="announcement-source-icon"
                    />
                    <span className="font-mono" style={{ fontSize: '0.76rem', color: 'var(--text-primary)' }}>
                      Bomba Fitness Gym
                    </span>
                    <span className="utility-sep">·</span>
                    <span className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {formatDateTime(announcement.publishedAt || announcement.createdAt)}
                    </span>
                  </div>

                  <h1 className="announcement-detail-title">{announcement.title}</h1>

                  <p className="announcement-detail-summary">{announcement.summary}</p>

                  <div className="announcement-detail-content">{announcement.content}</div>
                </div>
              </div>

              {/* BOTTOM OF CONTAINER: TAGS & INFORMATION */}
              <footer className="announcement-detail-footer">
                <div className="announcement-detail-tags">
                  <span className="badge badge-gold">{announcement.category}</span>
                  {(announcement.tags || []).map((tag) => (
                    <span key={tag} className="badge">
                      #{tag}
                    </span>
                  ))}
                </div>

                <div className="announcement-detail-info font-mono">
                  <span className="announcement-info-item">
                    <Clock size={13} /> {readMins} min read
                  </span>
                  {announcement.eventDate && (
                    <span className="announcement-info-item" style={{ color: 'var(--gold-primary)' }}>
                      <Calendar size={13} /> Event: {formatDateTime(announcement.eventDate)}
                    </span>
                  )}
                  {media.length > 0 && (
                    <span className="announcement-info-item">
                      {media.some((m) => m.type === 'video') ? <Film size={13} /> : <ImageIcon size={13} />}
                      {media.length} {media.length === 1 ? 'attachment' : 'attachments'}
                    </span>
                  )}
                </div>
              </footer>
            </article>

            {/* BOTTOM SELECTION OF RECENT ANNOUNCEMENTS */}
            {recent.length > 0 && (
              <section className="recent-announcements-section">
                <div className="recent-announcements-head">
                  <h2 className="font-display" style={{ fontSize: 'clamp(1.65rem, 2.8vw, 2.25rem)' }}>
                    Recent Announcements
                  </h2>
                  <Link to="/announcements" className="text-cta-link">
                    See all <ArrowRight size={16} />
                  </Link>
                </div>

                <div className="recent-announcements-grid">
                  {recent.map((item) => {
                    const itemMedia = getAnnouncementMedia(item);
                    const cover = itemMedia[0] || null;
                    return (
                      <Link
                        key={item.id}
                        to={`/announcements/${item.id}`}
                        className="recent-announcement-card"
                      >
                        <div className="recent-announcement-thumb">
                          {cover ? (
                            cover.type === 'video' ? (
                              <div className="recent-announcement-video-thumb">
                                <video src={cover.url} muted preload="metadata" />
                                <span className="recent-video-pill font-mono">
                                  <Film size={12} /> VIDEO
                                </span>
                              </div>
                            ) : (
                              <img src={cover.url} alt={item.title} loading="lazy" />
                            )
                          ) : (
                            <div className="media-fallback">
                              <Megaphone size={30} strokeWidth={1.3} />
                            </div>
                          )}
                        </div>

                        <div className="recent-announcement-body">
                          <div className="meta-line-muted">
                            {formatDateTime(item.publishedAt || item.createdAt)}
                          </div>
                          <h3 className="recent-announcement-title">{item.title}</h3>
                          <p className="recent-announcement-excerpt">{item.summary}</p>
                          <div className="recent-announcement-foot font-mono">
                            <span style={{ color: 'var(--gold-primary)' }}>{item.category}</span>
                            <span className="utility-sep">·</span>
                            <span>{estimateReadMinutes(`${item.summary} ${item.content}`)} min read</span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </section>
  );
}
