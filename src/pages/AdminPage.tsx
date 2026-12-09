import {
  ArrowLeft,
  Download,
  RefreshCw,
  Search,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import {
  CAMPAIGN_CONFIG,
  SHEEP_PERSONAS,
  SHEEP_TYPE_ORDER,
  VEHICLE_MODEL_OPTIONS,
} from '../../shared/quizConfig.ts';
import type { FunnelStatsResponse, LeadRecord } from '../../shared/types.ts';
import {
  buildOfflineCsvBlob,
  fetchAdminLeads,
  fetchAdminStats,
  isOfflineFallbackActive,
} from '../api/client.ts';

interface AdminPageProps {
  onBackHome: () => void;
}

const FUNNEL_STAGES = [
  { key: 'article', label: '0. 推文引流页' },
  { key: 'home', label: '1. H5 封面启程' },
  { key: 'quiz', label: '2. 6题答题页' },
  { key: 'result', label: '3. 羊格&车型结果' },
  { key: 'share', label: '4. 集赞海报页' },
  { key: 'lead', label: '5. 留资登记页' },
  { key: 'success', label: '6. 领奖凭证页' },
];

export const AdminPage: React.FC<AdminPageProps> = ({ onBackHome }) => {
  const [stats, setStats] = useState<FunnelStatsResponse | null>(null);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [sheepFilter, setSheepFilter] = useState('all');
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, leadsRes] = await Promise.all([
        fetchAdminStats(),
        fetchAdminLeads({
          sheepType: sheepFilter,
          vehicleModel: vehicleFilter,
          q: keyword,
        }),
      ]);
      setStats(statsRes);
      setLeads(leadsRes);
    } finally {
      setLoading(false);
    }
  }, [sheepFilter, vehicleFilter, keyword]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleExportCsv = () => {
    if (isOfflineFallbackActive()) {
      const blob = buildOfflineCsvBlob({
        sheepType: sheepFilter,
        vehicleModel: vehicleFilter,
        q: keyword,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'sundiro-honda-yangge-leads.csv';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return;
    }
    const params = new URLSearchParams();
    if (sheepFilter !== 'all') params.set('sheepType', sheepFilter);
    if (vehicleFilter !== 'all') params.set('vehicleModel', vehicleFilter);
    if (keyword.trim()) params.set('q', keyword.trim());
    window.location.href = `/api/admin/export.csv?${params.toString()}`;
  };

  const maxFunnelCount = Math.max(
    1,
    ...FUNNEL_STAGES.map((s) => stats?.stageCounts?.[s.key] ?? 0),
  );

  return (
    <div className="page-body">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 14,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900 }}>
            新大洲本田「羊格」测试 · 留资与跳转漏斗后台
          </h2>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
            {isOfflineFallbackActive()
              ? '当前为纯静态公网预览模式（留资暂存于当前设备浏览器，支持筛选与 CSV 导出；接入后端即可全站落库 SQLite）'
              : '实时持久化 SQLite 数据 · 支持按羊格/车型检索与一键 CSV 表格导出'}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="side-btn"
            onClick={() => void loadData()}
          >
            <RefreshCw size={14} />
            刷新
          </button>
          <button
            type="button"
            className="side-btn"
            style={{ background: '#1b2234', color: '#ffe08a', borderColor: '#1b2234' }}
            onClick={handleExportCsv}
          >
            <Download size={14} />
            导出 CSV
          </button>
          <button type="button" className="side-btn" onClick={onBackHome}>
            <ArrowLeft size={14} />
            回 H5 首页
          </button>
        </div>
      </div>

      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>留资总人数</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: 'var(--honda-red)', marginTop: 4 }}>
            {leads.length}
          </div>
        </div>
        <div className="admin-stat-card">
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>已锁黑色抽绳包名额</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#157347', marginTop: 4 }}>
            {stats?.campaignStatus.claimedCount ?? 0} / {CAMPAIGN_CONFIG.totalQuota}
          </div>
        </div>
        <div className="admin-stat-card">
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>完成 ≥5 次跳转会话</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#1E3A8A', marginTop: 4 }}>
            {stats?.fivePlusJumpSessions ?? 0}
          </div>
        </div>
        <div className="admin-stat-card">
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>累计页面跳转事件</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#C27803', marginTop: 4 }}>
            {stats?.totalJumpEvents ?? 0}
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 14,
          marginBottom: 14,
        }}
      >
        <section className="card">
          <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 900 }}>
            全链路 5+ 次跳转漏斗（独立会话到达）
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {FUNNEL_STAGES.map((stage) => {
              const cnt = stats?.stageCounts?.[stage.key] ?? 0;
              const pct = Math.round((cnt / maxFunnelCount) * 100);
              return (
                <div key={stage.key}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 12,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
                    <span>{stage.label}</span>
                    <span>{cnt} 人</span>
                  </div>
                  <div className="radar-bar-track">
                    <div
                      className="radar-bar-fill"
                      style={{ width: `${pct}%`, background: 'var(--honda-red)' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card">
          <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 900 }}>
            留资用户羊格 & 匹配车型分布
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {SHEEP_TYPE_ORDER.map((id) => {
              const p = SHEEP_PERSONAS[id];
              const cnt = stats?.sheepDistribution?.[id] ?? 0;
              return (
                <div
                  key={id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 12,
                    background: '#faf4ec',
                  }}
                >
                  <img
                    src={p.avatarUrl}
                    alt={p.name}
                    style={{ width: 38, height: 38, borderRadius: 10, objectFit: 'cover' }}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 800 }}>
                      {p.name} · {p.vehicle.modelCode}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{p.vehicle.category}</div>
                  </div>
                  <strong style={{ fontSize: 16, color: p.themeColor }}>{cnt} 条</strong>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 12,
            alignItems: 'center',
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 180px' }}>
            <Search
              size={14}
              style={{ position: 'absolute', left: 10, top: 12, color: '#999' }}
            />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: 30, paddingTop: 8, paddingBottom: 8, fontSize: 13 }}
              placeholder="搜索姓名、编号、城市或门店…"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>

          <select
            className="form-select"
            style={{ width: 'auto', padding: '8px 10px', fontSize: 13 }}
            value={sheepFilter}
            onChange={(e) => setSheepFilter(e.target.value)}
          >
            <option value="all">全部羊格</option>
            {SHEEP_TYPE_ORDER.map((id) => (
              <option key={id} value={id}>
                {SHEEP_PERSONAS[id].name}
              </option>
            ))}
          </select>

          <select
            className="form-select"
            style={{ width: 'auto', padding: '8px 10px', fontSize: 13 }}
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
          >
            <option value="all">全部车型</option>
            {VEHICLE_MODEL_OPTIONS.map((v) => (
              <option key={v.modelCode} value={v.modelName}>
                {v.modelCode}
              </option>
            ))}
          </select>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>登记编号</th>
                <th>姓名</th>
                <th>手机号（脱敏）</th>
                <th>羊格结果</th>
                <th>意向车型</th>
                <th>城市与门店</th>
                <th>锁包名额</th>
                <th>跳转数</th>
                <th>登记时间</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 24, color: '#888' }}>
                    正在加载留资数据…
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 24, color: '#888' }}>
                    暂无留资记录，完成 H5 测试提交后将实时展示于此
                  </td>
                </tr>
              ) : (
                leads.map((item) => (
                  <tr key={item.leadNo}>
                    <td style={{ fontWeight: 800, color: 'var(--honda-red)' }}>{item.leadNo}</td>
                    <td style={{ fontWeight: 700 }}>{item.name}</td>
                    <td>{item.phoneMasked}</td>
                    <td>{item.sheepName}</td>
                    <td>{item.vehicleModel.replace('新大洲本田 ', '')}</td>
                    <td>
                      {item.city} · {item.dealer}
                    </td>
                    <td>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          fontSize: 11,
                          fontWeight: 800,
                          background: item.prizeReserved ? '#e8f7ee' : '#f1f3f5',
                          color: item.prizeReserved ? '#157347' : '#6c757d',
                        }}
                      >
                        {item.prizeReserved ? '已锁定' : '普通登记'}
                      </span>
                    </td>
                    <td style={{ fontWeight: 800 }}>{item.jumpCount} 次</td>
                    <td>{new Date(item.createdAt).toLocaleString('zh-CN')}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
