import type { CSSProperties } from "react";

function Line({ width = "100%", height = 12, className = "" }: { width?: string; height?: number; className?: string }) {
  return <span className={`skeleton skeleton-line ${className}`} style={{ width, height }} />;
}

function HeadingSkeleton() {
  return (
    <div className="page-heading">
      <div>
        <Line width="86px" height={10} />
        <Line width="310px" height={34} className="skeleton-gap-lg" />
        <Line width="430px" height={13} className="skeleton-gap" />
      </div>
      <div className="skeleton-actions">
        <span className="skeleton skeleton-button" />
        <span className="skeleton skeleton-button skeleton-button-primary" />
      </div>
    </div>
  );
}

function MetricCardSkeleton() {
  return (
    <div className="card metric-card skeleton-pad">
      <div className="skeleton-between"><Line width="96px" height={11} /><span className="skeleton skeleton-icon" /></div>
      <Line width="64px" height={36} className="skeleton-gap-lg" />
      <Line width="72%" height={10} className="skeleton-gap" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="skeleton-page" aria-label="Loading dashboard" aria-busy="true">
      <HeadingSkeleton />
      <div className="metrics-grid">{[0, 1, 2, 3].map((item) => <MetricCardSkeleton key={item} />)}</div>
      <div className="dashboard-grid">
        <div className="stack">
          <div className="card skeleton-pad">
            <div className="skeleton-between"><div><Line width="190px" height={17} /><Line width="260px" height={11} className="skeleton-gap" /></div><Line width="90px" height={12} /></div>
            <div className="skeleton-chart-row">
              <span className="skeleton skeleton-donut" />
              <div className="skeleton-grow">{[78, 44, 58, 36].map((width, item) => <div className="skeleton-bar-row" key={item}><Line width="72px" height={11} /><span className="skeleton skeleton-bar" style={{ "--skeleton-width": `${width}%` } as CSSProperties} /></div>)}</div>
            </div>
          </div>
          <div className="card skeleton-pad">
            <div className="skeleton-between"><div><Line width="170px" height={17} /><Line width="240px" height={11} className="skeleton-gap" /></div><Line width="80px" height={12} /></div>
            <div className="stack" style={{ marginTop: 22 }}>{[0, 1, 2].map((item) => <div className="skeleton-list-row" key={item}><span className="skeleton skeleton-square" /><div className="skeleton-grow"><Line width="42%" height={12} /><Line width="65%" height={10} className="skeleton-gap-sm" /></div><Line width="86px" height={22} /></div>)}</div>
          </div>
        </div>
        <div className="stack">
          <div className="card skeleton-pad"><Line width="150px" height={17} /><div className="skeleton-card-grid">{[0, 1, 2, 3].map((item) => <div className="skeleton-tile" key={item}><Line width="72%" height={11} /><Line width="90%" height={10} className="skeleton-gap-sm" /></div>)}</div></div>
          <div className="card skeleton-pad"><Line width="140px" height={17} /><div className="stack" style={{ marginTop: 22 }}>{[74, 48, 22].map((width, item) => <div className="skeleton-bar-row" key={item}><Line width="74px" height={11} /><span className="skeleton skeleton-bar" style={{ "--skeleton-width": `${width}%` } as CSSProperties} /><Line width="24px" height={11} /></div>)}</div></div>
          <div className="skeleton skeleton-cta" />
        </div>
      </div>
    </div>
  );
}

export function SuppliersSkeleton() {
  return (
    <div className="skeleton-page" aria-label="Loading suppliers" aria-busy="true">
      <HeadingSkeleton />
      <div className="card filter-bar">
        {[180, 90, 90, 90].map((width, item) => <div className="skeleton-grow" key={item}><Line width="72px" height={10} /><span className="skeleton skeleton-input" /></div>)}
        <span className="skeleton skeleton-button" />
      </div>
      <div className="skeleton-between" style={{ margin: "18px 2px" }}><Line width="130px" height={11} /><Line width="86px" height={11} /></div>
      <div className="directory-list">{[0, 1, 2, 3, 4, 5].map((item) => (
        <div className="card supplier-card skeleton-pad" key={item}>
          <div className="skeleton-between"><div><Line width="62%" height={15} /><Line width="42%" height={10} className="skeleton-gap-sm" /></div><span className="skeleton skeleton-pill" /></div>
          <Line width="54%" height={11} className="skeleton-gap-lg" />
          <div className="skeleton-actions" style={{ marginTop: 15 }}><span className="skeleton skeleton-pill" /><span className="skeleton skeleton-pill" /></div>
          <div className="skeleton-between" style={{ marginTop: "auto", paddingTop: 28 }}><Line width="92px" height={28} /><Line width="104px" height={11} /></div>
        </div>
      ))}</div>
    </div>
  );
}

export function SupplierDetailSkeleton() {
  return (
    <div className="skeleton-page" aria-label="Loading supplier workspace" aria-busy="true">
      <Line width="140px" height={12} />
      <div className="supplier-hero skeleton-hero">
        <div className="skeleton-grow"><Line width="180px" height={10} /><Line width="390px" height={35} className="skeleton-gap-lg" /><Line width="320px" height={12} className="skeleton-gap" /></div>
        <div className="skeleton-ring-card"><span className="skeleton skeleton-ring" /><div className="skeleton-grow"><Line width="150px" height={12} /><Line width="110px" height={10} className="skeleton-gap-sm" /></div></div>
      </div>
      <div className="skeleton-tabs">{[96, 96, 100, 128].map((width, item) => <span className="skeleton skeleton-tab" key={item} style={{ width }} />)}</div>
      <div className="workspace-grid">
        <div className="stack">
          <div className="card skeleton-pad"><Line width="280px" height={17} /><div className="skeleton-tile skeleton-tile-large"><Line width="94%" height={11} /><Line width="84%" height={11} className="skeleton-gap-sm" /><Line width="70%" height={11} className="skeleton-gap-sm" /></div></div>
          <div className="card skeleton-pad"><Line width="190px" height={17} /><div className="stack" style={{ marginTop: 23 }}>{[72, 85, 58, 66].map((width, item) => <div key={item}><div className="skeleton-between"><Line width="150px" height={11} /><Line width="116px" height={10} /></div><span className="skeleton skeleton-bar skeleton-bar-wide" style={{ "--skeleton-width": `${width}%` } as CSSProperties} /></div>)}</div></div>
        </div>
        <div className="stack">
          <div className="card skeleton-pad"><Line width="145px" height={17} /><div className="skeleton-card-grid">{Array.from({ length: 4 }, (_, item) => <div className="skeleton-tile" key={item}><Line width="44%" height={9} /><Line width="78%" height={11} className="skeleton-gap-sm" /></div>)}</div></div>
          <div className="card skeleton-pad"><Line width="160px" height={17} /><div className="stack" style={{ marginTop: 20 }}>{[0, 1, 2, 3].map((item) => <div className="skeleton-list-row" key={item}><span className="skeleton skeleton-square" /><div className="skeleton-grow"><Line width="52%" height={11} /><Line width="68%" height={9} className="skeleton-gap-sm" /></div></div>)}</div></div>
        </div>
      </div>
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div className="skeleton-page" aria-label="Loading form" aria-busy="true">
      <HeadingSkeleton />
      <div className="card form-card skeleton-pad">
        <Line width="72%" height={42} />
        <div className="form-grid" style={{ marginTop: 28 }}>{Array.from({ length: 8 }, (_, item) => <div key={item}><Line width="42%" height={10} /><span className="skeleton skeleton-input" /></div>)}</div>
        <div className="skeleton-actions skeleton-form-actions"><span className="skeleton skeleton-button" /><span className="skeleton skeleton-button skeleton-button-primary" /></div>
      </div>
    </div>
  );
}

export function AssistantSkeleton() {
  return (
    <div className="skeleton-page" aria-label="Loading risk copilot" aria-busy="true">
      <HeadingSkeleton />
      <div className="assistant-layout">
        <div className="card chat-card skeleton-chat">
          <div className="chat-head"><span className="skeleton skeleton-square" /><div className="skeleton-grow"><Line width="160px" height={12} /><Line width="230px" height={9} className="skeleton-gap-sm" /></div><Line width="70px" height={20} /></div>
          <div className="skeleton-chat-center"><span className="skeleton skeleton-icon skeleton-icon-lg" /><Line width="210px" height={17} /><Line width="340px" height={11} /><Line width="280px" height={11} /></div>
          <div className="chat-composer"><span className="skeleton skeleton-input skeleton-grow" /><span className="skeleton skeleton-icon" /></div>
        </div>
        <div className="stack"><div className="card skeleton-pad"><Line width="140px" height={16} /><div className="stack" style={{ marginTop: 20 }}>{[0, 1, 2, 3].map((item) => <span className="skeleton skeleton-prompt" key={item} />)}</div></div><div className="card skeleton-pad"><Line width="140px" height={16} /><div className="stack" style={{ marginTop: 20 }}>{[0, 1, 2, 3, 4].map((item) => <div className="skeleton-list-row" key={item}><span className="skeleton skeleton-square" /><div className="skeleton-grow"><Line width="48%" height={11} /><Line width="72%" height={9} className="skeleton-gap-sm" /></div></div>)}</div></div></div>
      </div>
    </div>
  );
}

export function AdminSkeleton() {
  return (
    <div className="skeleton-page" aria-label="Loading admin console" aria-busy="true">
      <HeadingSkeleton />
      <div className="metrics-grid">{[0, 1, 2, 3].map((item) => <MetricCardSkeleton key={item} />)}</div>
      <div className="skeleton-tabs">{[96, 110, 90].map((width, item) => <span className="skeleton skeleton-tab" key={item} style={{ width }} />)}</div>
      <div className="admin-grid"><div className="card skeleton-pad"><Line width="190px" height={17} /><div className="skeleton-card-grid">{Array.from({ length: 4 }, (_, item) => <div className="skeleton-tile" key={item}><Line width="65%" height={11} /><span className="skeleton skeleton-bar skeleton-bar-wide" style={{ "--skeleton-width": "60%" } as CSSProperties} /></div>)}</div><div className="form-grid" style={{ marginTop: 24 }}>{Array.from({ length: 4 }, (_, item) => <div key={item}><Line width="50%" height={10} /><span className="skeleton skeleton-input" /></div>)}</div></div><div className="card skeleton-pad"><Line width="160px" height={17} /><div className="skeleton-tile skeleton-tile-large"><Line width="94%" height={11} /><Line width="82%" height={11} className="skeleton-gap-sm" /></div></div></div>
    </div>
  );
}
