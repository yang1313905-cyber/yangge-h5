import {
  Activity,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Gift,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Undo2,
  Users,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import {
  CAMPAIGN_CONFIG,
  SHEEP_PERSONAS,
  SHEEP_TYPE_ORDER,
  VEHICLE_MODEL_OPTIONS,
} from '../../../shared/quizConfig.ts';
import type {
  AdminLeadListResponse,
  AdminSessionResponse,
  FunnelStatsResponse,
  LeadRecord,
} from '../../../shared/types.ts';
import {
  checkAdminSession,
  exportAdminLeadsCsv,
  fetchAdminLeads,
  fetchAdminStats,
  getAdminBackendMode,
  loginAdmin,
  logoutAdmin,
  verifyAdminLeadPrize,
} from './api/adminClient.ts';

type AdminTab = 'overview' | 'leads' | 'funnel';

const FUNNEL_STAGES = [
  { key: 'article', label: '0. 公众号推文引流页' },
  { key: 'home', label: '1. H5 活动封面启程' },
  { key: 'quiz', label: '2. 6 道趣味测试答题' },
  { key: 'result', label: '3. 羊格与本命车型结果' },
  { key: 'share', label: '4. 朋友圈集赞海报页' },
  { key: 'lead', label: '5. 留资登记表单页' },
  { key: 'success', label: '6. 领奖核销凭证页' },
];

export const AdminApp: React.FC = () => {
  const [authChecking, setAuthChecking] = useState(true);
  const [session, setSession] = useState<AdminSessionResponse | null>(null);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<FunnelStatsResponse | null>(null);
  const [leadPage, setLeadPage] = useState<AdminLeadListResponse | null>(null);
  const [sheepFilter, setSheepFilter] = useState('all');
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [prizeFilter, setPrizeFilter] = useState('all');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');
  const [exporting, setExporting] = useState(false);

  // 核销操作弹窗
  const [verifyTarget, setVerifyTarget] = useState<LeadRecord | null>(null);
  const [verifyAction, setVerifyAction] = useState<'verify' | 'unverify'>('verify');
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');

  useEffect(() => {
    void checkAdminSession().then((res) => {
      setSession(res);
      setAuthChecking(false);
    });
  }, []);

  const loadDashboardData = useCallback(async () => {
    if (!session) return;
    setLoadingData(true);
    setDataError('');
    try {
      const [statsRes, leadsRes] = await Promise.all([
        fetchAdminStats(),
        fetchAdminLeads({
          sheepType: sheepFilter,
          vehicleModel: vehicleFilter,
          prizeStatus: prizeFilter,
          q: keyword,
          page,
          pageSize: 20,
        }),
      ]);
      setStats(statsRes);
      setLeadPage(leadsRes);
    } catch (err) {
      if (err instanceof Error && err.message === 'UNAUTHORIZED') {
        setSession(null);
        setLoginError('登录会话已过期，请重新登录');
      } else {
        setDataError(err instanceof Error ? err.message : '加载后台数据失败');
      }
    } finally {
      setLoadingData(false);
    }
  }, [session, sheepFilter, vehicleFilter, prizeFilter, keyword, page]);

  useEffect(() => {
    if (session) {
      void loadDashboardData();
    }
  }, [session, loadDashboardData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await loginAdmin(username, password);
      setSession({
        ok: true,
        authenticated: true,
        admin: res.admin,
        expiresAt: res.expiresAt,
      });
      setPassword('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : '登录失败');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logoutAdmin();
    setSession(null);
    setStats(null);
    setLeadPage(null);
  };

  const handleExport = async () => {
    setExporting(true);
    setDataError('');
    try {
      await exportAdminLeadsCsv({
        sheepType: sheepFilter,
        vehicleModel: vehicleFilter,
        prizeStatus: prizeFilter,
        q: keyword,
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'UNAUTHORIZED') {
        setSession(null);
        setLoginError('登录会话已过期，请重新登录');
      } else {
        setDataError(err instanceof Error ? err.message : '导出 CSV 失败');
      }
    } finally {
      setExporting(false);
    }
  };

  const openVerifyModal = (lead: LeadRecord, action: 'verify' | 'unverify') => {
    setVerifyTarget(lead);
    setVerifyAction(action);
    setVerifyNote(lead.verifyNote ?? '');
    setVerifyError('');
  };

  const handleConfirmVerify = async () => {
    if (!verifyTarget) return;
    setVerifying(true);
    setVerifyError('');
    try {
      await verifyAdminLeadPrize(verifyTarget.leadNo, verifyAction, verifyNote);
      setVerifyTarget(null);
      await loadDashboardData();
    } catch (err) {
      if (err instanceof Error && err.message === 'UNAUTHORIZED') {
        setVerifyTarget(null);
        setSession(null);
        setLoginError('登录会话已过期，请重新登录');
      } else {
        setVerifyError(err instanceof Error ? err.message : '操作失败');
      }
    } finally {
      setVerifying(false);
    }
  };

  const mode = getAdminBackendMode();

  if (authChecking) {
    return (
      <div className="login-shell">
        <div className="login-card" style={{ textAlign: 'center', padding: 40 }}>
          <div style={{ fontSize: 14, color: '#6b7280' }}>正在校验管理员会话…</div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="login-shell">
        <form className="login-card" onSubmit={handleLogin}>
          <div className="login-brand">
            <div className="login-badge">H</div>
            <div>
              <h1>运营管理后台</h1>
              <p className="sub">新大洲本田「羊格」活动 · 独立管理员入口</p>
            </div>
          </div>

          {loginError && (
            <div className="alert-error" role="alert">
              {loginError}
            </div>
          )}

          <div className="field">
            <label htmlFor="admin-username">管理员账号</label>
            <input
              id="admin-username"
              type="text"
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="admin-password">管理员口令</label>
            <input
              id="admin-password"
              type="password"
              className="input"
              placeholder="请输入管理员口令"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '11px 16px', fontSize: 14, marginTop: 6 }}
            disabled={loggingIn}
            id="btn-admin-login"
          >
            <Lock size={15} />
            {loggingIn ? '正在验证身份…' : '登录管理员后台'}
          </button>

          <div className="alert-info">
            <ShieldCheck size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            本入口已与 C 端 H5 完全物理隔离。生产环境请通过服务端环境变量{' '}
            <code>ADMIN_USERNAME</code> / <code>ADMIN_PASSWORD</code> 自定义口令；本地演示及纯静态预览默认口令请见项目 README。
          </div>
        </form>
      </div>
    );
  }

  const maxFunnelCount = Math.max(
    1,
    ...FUNNEL_STAGES.map((s) => stats?.stageCounts?.[s.key] ?? 0),
  );
  const totalLeads = stats?.totalLeads ?? leadPage?.total ?? 0;
  const maxSheepCount = Math.max(
    1,
    ...SHEEP_TYPE_ORDER.map((id) => stats?.sheepDistribution?.[id] ?? 0),
  );
  const h5EntryHref = window.location.pathname.includes('/admin') ? '../' : 'http://127.0.0.1:5173/';

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="sidebar-brand">
          <div className="login-badge" style={{ width: 34, height: 34, fontSize: 15 }}>
            H
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 900, color: '#fff' }}>新大洲本田</div>
            <div style={{ fontSize: 11, color: '#9ca3af' }}>活动运营管理中心</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="后台导航">
          <button
            type="button"
            className={`nav-item ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <BarChart3 size={17} />
            活动数据总览
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === 'leads' ? 'active' : ''}`}
            onClick={() => setActiveTab('leads')}
          >
            <Users size={17} />
            留资明细与核销
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === 'funnel' ? 'active' : ''}`}
            onClick={() => setActiveTab('funnel')}
          >
            <Activity size={17} />
            5 步跳转漏斗
          </button>
        </nav>

        <div className="sidebar-footer">
          <div style={{ marginBottom: 8 }}>
            当前版本：<strong>{CAMPAIGN_CONFIG.campaignVersion}</strong>
          </div>
          <a
            href={h5EntryHref}
            target="_blank"
            rel="noreferrer"
            style={{
              color: '#cbd5e1',
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontWeight: 600,
            }}
          >
            <ExternalLink size={13} />
            新窗口预览 C 端 H5
          </a>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 16 }}>
              {activeTab === 'overview'
                ? '活动数据总览'
                : activeTab === 'leads'
                  ? '留资客户管理与抽绳包核销'
                  : '全链路 5+ 次跳转漏斗分析'}
            </strong>
            <span className={`mode-badge ${mode === 'live' ? 'live' : 'preview'}`}>
              <ShieldCheck size={13} />
              {mode === 'live' ? '服务端数据库模式（已鉴权）' : '静态预览模式（本机数据）'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
              管理员：<strong>{session.admin.username}</strong>
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void loadDashboardData()}
              disabled={loadingData}
            >
              <RefreshCw size={13} />
              刷新
            </button>
            <button
              type="button"
              className="btn btn-dark btn-sm"
              onClick={() => void handleExport()}
              disabled={exporting}
            >
              <Download size={13} />
              {exporting ? '导出中…' : '导出全量 CSV'}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => void handleLogout()}>
              <LogOut size={13} />
              退出
            </button>
          </div>
        </header>

        <main className="admin-content">
          {dataError && (
            <div className="alert-error" role="alert">
              {dataError}
            </div>
          )}

          <section className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">留资客户总数</div>
              <div className="kpi-value" style={{ color: 'var(--brand)' }}>
                {totalLeads}
              </div>
              <div className="kpi-sub">独立访问会话：{stats?.uniqueSessions ?? 0}</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">限量黑色抽绳包锁定量</div>
              <div className="kpi-value" style={{ color: 'var(--green)' }}>
                {stats?.campaignStatus.claimedCount ?? 0}
                <span style={{ fontSize: 15, color: 'var(--ink-muted)', fontWeight: 600 }}>
                  {' '}
                  / {CAMPAIGN_CONFIG.totalQuota}
                </span>
              </div>
              <div className="kpi-sub">
                剩余名额：{stats?.campaignStatus.remainingQuota ?? CAMPAIGN_CONFIG.totalQuota} 只
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">已核销发放抽绳包</div>
              <div className="kpi-value" style={{ color: 'var(--blue)' }}>
                {stats?.campaignStatus.verifiedCount ?? 0}
              </div>
              <div className="kpi-sub">
                待核验发放：
                {Math.max(
                  0,
                  (stats?.campaignStatus.claimedCount ?? 0) -
                    (stats?.campaignStatus.verifiedCount ?? 0),
                )}{' '}
                只
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">完成 ≥5 次跳转会话</div>
              <div className="kpi-value" style={{ color: 'var(--amber)' }}>
                {stats?.fivePlusJumpSessions ?? 0}
              </div>
              <div className="kpi-sub">累计路由跳转事件：{stats?.totalJumpEvents ?? 0}</div>
            </div>
          </section>

          {activeTab === 'overview' && (
            <>
              <div className="two-col">
                <section className="panel">
                  <div className="panel-header">
                    <h2 className="panel-title">四大羊格结果分布</h2>
                    <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>按已留资客户统计</span>
                  </div>
                  {SHEEP_TYPE_ORDER.map((id) => {
                    const p = SHEEP_PERSONAS[id];
                    const cnt = stats?.sheepDistribution?.[id] ?? 0;
                    const pct = Math.round((cnt / maxSheepCount) * 100);
                    return (
                      <div className="bar-row" key={id}>
                        <div className="bar-meta">
                          <span>
                            {p.name}（{p.mbtiCode} · {p.vehicle.modelCode}）
                          </span>
                          <span style={{ color: p.themeColor }}>{cnt} 人</span>
                        </div>
                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={{ width: `${pct}%`, background: p.themeColor }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </section>

                <section className="panel">
                  <div className="panel-header">
                    <h2 className="panel-title">意向车型热度分布</h2>
                    <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>含用户手动切换车型</span>
                  </div>
                  {VEHICLE_MODEL_OPTIONS.map((v) => {
                    const cnt = stats?.vehicleDistribution?.[v.modelName] ?? 0;
                    const pct = totalLeads > 0 ? Math.round((cnt / totalLeads) * 100) : 0;
                    return (
                      <div className="bar-row" key={v.modelCode}>
                        <div className="bar-meta">
                          <span>
                            {v.modelCode} · {v.category}
                          </span>
                          <span>
                            {cnt} 人（{pct}%）
                          </span>
                        </div>
                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={{ width: `${pct}%`, background: '#111827' }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </section>
              </div>

              <section className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">最新留资记录（前 5 条）</h2>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setActiveTab('leads')}
                  >
                    进入留资与核销管理
                  </button>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>登记编号</th>
                        <th>姓名</th>
                        <th>脱敏手机号</th>
                        <th>羊格</th>
                        <th>意向车型</th>
                        <th>门店</th>
                        <th>奖品状态</th>
                        <th>提交时间</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(leadPage?.leads ?? []).slice(0, 5).map((item) => (
                        <tr key={item.leadNo}>
                          <td style={{ fontWeight: 800, color: 'var(--brand)' }}>{item.leadNo}</td>
                          <td style={{ fontWeight: 700 }}>{item.name}</td>
                          <td>{item.phoneMasked}</td>
                          <td>{item.sheepName}</td>
                          <td>{item.vehicleModel.replace('新大洲本田 ', '')}</td>
                          <td>
                            {item.city} · {item.dealer}
                          </td>
                          <td>
                            {item.prizeVerified ? (
                              <span className="pill pill-blue">已核销发奖</span>
                            ) : item.prizeReserved ? (
                              <span className="pill pill-green">已锁名额待核销</span>
                            ) : (
                              <span className="pill pill-gray">普通留资</span>
                            )}
                          </td>
                          <td>{new Date(item.createdAt).toLocaleString('zh-CN')}</td>
                        </tr>
                      ))}
                      {(leadPage?.leads.length ?? 0) === 0 && (
                        <tr>
                          <td colSpan={8} style={{ textAlign: 'center', padding: 26, color: '#888' }}>
                            暂无留资记录
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {activeTab === 'leads' && (
            <section className="panel">
              <div className="filter-bar">
                <div style={{ position: 'relative', flex: '1 1 220px' }}>
                  <Search
                    size={14}
                    style={{ position: 'absolute', left: 10, top: 12, color: '#9ca3af' }}
                  />
                  <input
                    type="text"
                    className="input"
                    style={{ paddingLeft: 32, paddingTop: 8, paddingBottom: 8, fontSize: 13 }}
                    placeholder="搜索登记编号、姓名、手机号、城市或门店…"
                    value={keyword}
                    onChange={(e) => {
                      setKeyword(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>

                <select
                  className="select"
                  style={{ width: 'auto', padding: '8px 10px', fontSize: 13 }}
                  value={sheepFilter}
                  onChange={(e) => {
                    setSheepFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">全部羊格</option>
                  {SHEEP_TYPE_ORDER.map((id) => (
                    <option key={id} value={id}>
                      {SHEEP_PERSONAS[id].name}
                    </option>
                  ))}
                </select>

                <select
                  className="select"
                  style={{ width: 'auto', padding: '8px 10px', fontSize: 13 }}
                  value={vehicleFilter}
                  onChange={(e) => {
                    setVehicleFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">全部车型</option>
                  {VEHICLE_MODEL_OPTIONS.map((v) => (
                    <option key={v.modelCode} value={v.modelName}>
                      {v.modelCode}
                    </option>
                  ))}
                </select>

                <select
                  className="select"
                  style={{ width: 'auto', padding: '8px 10px', fontSize: 13 }}
                  value={prizeFilter}
                  onChange={(e) => {
                    setPrizeFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">全部奖品状态</option>
                  <option value="reserved">已锁名额（待核销）</option>
                  <option value="verified">已核销发奖</option>
                  <option value="normal">普通留资</option>
                </select>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>登记编号</th>
                      <th>姓名</th>
                      <th>脱敏手机号</th>
                      <th>羊格结果</th>
                      <th>意向车型</th>
                      <th>城市与门店</th>
                      <th>奖品与核销状态</th>
                      <th>跳转数</th>
                      <th>版本</th>
                      <th>提交时间</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingData && !leadPage ? (
                      <tr>
                        <td colSpan={11} style={{ textAlign: 'center', padding: 28, color: '#888' }}>
                          正在加载数据…
                        </td>
                      </tr>
                    ) : (leadPage?.leads.length ?? 0) === 0 ? (
                      <tr>
                        <td colSpan={11} style={{ textAlign: 'center', padding: 28, color: '#888' }}>
                          没有匹配当前筛选条件的留资记录
                        </td>
                      </tr>
                    ) : (
                      leadPage?.leads.map((item) => (
                        <tr key={item.leadNo}>
                          <td style={{ fontWeight: 800, color: 'var(--brand)' }}>{item.leadNo}</td>
                          <td style={{ fontWeight: 700 }}>{item.name}</td>
                          <td>{item.phoneMasked}</td>
                          <td>{item.sheepName}</td>
                          <td>{item.vehicleModel.replace('新大洲本田 ', '')}</td>
                          <td>
                            {item.city} · {item.dealer}
                          </td>
                          <td>
                            {item.prizeVerified ? (
                              <span className="pill pill-blue" title={item.verifyNote ?? ''}>
                                <CheckCircle2 size={12} />
                                已核销发奖
                              </span>
                            ) : item.prizeReserved ? (
                              <span className="pill pill-green">
                                <Gift size={12} />
                                待核销（已锁包）
                              </span>
                            ) : (
                              <span className="pill pill-gray">普通留资</span>
                            )}
                          </td>
                          <td style={{ fontWeight: 700 }}>{item.jumpCount} 次</td>
                          <td>
                            <code>{item.campaignVersion}</code>
                          </td>
                          <td>{new Date(item.createdAt).toLocaleString('zh-CN')}</td>
                          <td>
                            {item.prizeReserved && !item.prizeVerified && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => openVerifyModal(item, 'verify')}
                              >
                                核销发奖
                              </button>
                            )}
                            {item.prizeVerified && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => openVerifyModal(item, 'unverify')}
                              >
                                <Undo2 size={12} />
                                撤销核销
                              </button>
                            )}
                            {!item.prizeReserved && (
                              <span style={{ color: '#9ca3af', fontSize: 12 }}>—</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {leadPage && (
                <div className="pagination">
                  <span>
                    共 <strong>{leadPage.total}</strong> 条记录，第 {leadPage.page} /{' '}
                    {leadPage.totalPages} 页
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={leadPage.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft size={14} />
                      上一页
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={leadPage.page >= leadPage.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      下一页
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {activeTab === 'funnel' && (
            <section className="panel">
              <div className="panel-header">
                <h2 className="panel-title">C 端全链路 5+ 次页面跳转漏斗（独立会话去重）</h2>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  总跳转事件：{stats?.totalJumpEvents ?? 0} 次
                </span>
              </div>

              {FUNNEL_STAGES.map((stage, index) => {
                const count = stats?.stageCounts?.[stage.key] ?? 0;
                const pct = Math.round((count / maxFunnelCount) * 100);
                const prevCount =
                  index > 0 ? (stats?.stageCounts?.[FUNNEL_STAGES[index - 1].key] ?? 0) : 0;
                const stepRate =
                  index > 0 && prevCount > 0
                    ? `${Math.min(100, Math.round((count / prevCount) * 100))}%`
                    : '—';
                return (
                  <div className="bar-row" key={stage.key}>
                    <div className="bar-meta">
                      <span>{stage.label}</span>
                      <span>
                        <strong>{count}</strong> 会话
                        {index > 0 && (
                          <span style={{ color: 'var(--ink-muted)', marginLeft: 10 }}>
                            较上步留存：{stepRate}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="bar-track" style={{ height: 12 }}>
                      <div
                        className="bar-fill"
                        style={{
                          width: `${pct}%`,
                          background: 'linear-gradient(90deg, #ff6b35 0%, #e60012 100%)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </section>
          )}
        </main>
      </div>

      {verifyTarget && (
        <div
          className="modal-overlay"
          onClick={() => !verifying && setVerifyTarget(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 900 }}>
              {verifyAction === 'verify' ? '确认核销限量黑色抽绳包' : '撤销该记录的核销状态'}
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--ink-muted)', lineHeight: 1.55 }}>
              登记编号：<strong>{verifyTarget.leadNo}</strong> · 客户：
              <strong>{verifyTarget.name}</strong>（{verifyTarget.phoneMasked}）
            </p>

            {verifyError && <div className="alert-error">{verifyError}</div>}

            {verifyAction === 'verify' && (
              <div className="field">
                <label htmlFor="verify-note-input">核销备注（选填，如集赞数或快递单号）</label>
                <input
                  id="verify-note-input"
                  type="text"
                  className="input"
                  placeholder="例如：朋友圈已集满 12 赞，顺丰寄出"
                  maxLength={120}
                  value={verifyNote}
                  onChange={(e) => setVerifyNote(e.target.value)}
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setVerifyTarget(null)}
                disabled={verifying}
              >
                取消
              </button>
              <button
                type="button"
                className={`btn ${verifyAction === 'verify' ? 'btn-primary' : 'btn-dark'}`}
                onClick={() => void handleConfirmVerify()}
                disabled={verifying}
              >
                {verifying
                  ? '处理中…'
                  : verifyAction === 'verify'
                    ? '确认一次性核销发奖'
                    : '确认撤销核销'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
