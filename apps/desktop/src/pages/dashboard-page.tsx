import { ArrowUpRight, BadgeCheck, Clock3, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { ErrorAlert } from '@/components/ui/error-alert';
import { PageHeader } from '@/components/ui/page-header';
import { PermissionDenied } from '@/components/ui/permission-denied';
import { Spinner } from '@/components/ui/spinner';
import { getReportOverview, type ReportOverview } from '@/lib/admin-api';
import { getErrorMessage } from '@/lib/error-messages';
import { formatDateTime } from '@/lib/format';
import { roleLabel } from '@/lib/labels';
import { hasPermission } from '@/lib/permissions';
import { useSession } from '@/session/session-context';

export function DashboardPage() {
  const { user, token } = useSession();
  const role = user?.role ?? null;
  const canReadReport = hasPermission(role, { report: ['read'] });
  const canReadProducts = hasPermission(role, { product: ['read'] });
  const canReadStock = hasPermission(role, { stock: ['read'] });

  const [overview, setOverview] = useState<ReportOverview | null>(null);
  const [isLoading, setIsLoading] = useState(canReadReport);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canReadReport || !token) {
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    getReportOverview(token, controller.signal)
      .then(result => {
        setOverview(result);
      })
      .catch(fetchError => {
        if (controller.signal.aborted) {
          return;
        }

        setError(getErrorMessage(fetchError));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [canReadReport, token]);

  if (!user) {
    return null;
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Operação"
        title={`Olá, ${user.name.split(' ')[0]}`}
        description="Resumo da sua sessão e atalhos para as áreas liberadas ao seu perfil."
        actions={<Badge tone="info">{roleLabel(user.role)}</Badge>}
      />

      <div className="dashboard-grid">
        <Card className="dashboard-hero">
          <CardHeader
            title="Sessão atual"
            description="A autenticação usa o token guardado no cofre do sistema operacional."
          />
          <dl className="detail-list">
            <div>
              <dt>Nome</dt>
              <dd>{user.name}</dd>
            </div>
            <div>
              <dt>E-mail</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>Perfil</dt>
              <dd>{roleLabel(user.role)}</dd>
            </div>
            <div>
              <dt>ID do usuário</dt>
              <dd className="mono">{user.id}</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <CardHeader
            title="Permissões"
            description="A API continua sendo a autoridade final em cada requisição."
          />
          <ul className="permission-list">
            <li>
              <ShieldCheck aria-hidden="true" />
              <span>Catálogo</span>
              <Badge tone={canReadProducts ? 'success' : 'neutral'}>
                {canReadProducts ? 'liberado' : 'sem acesso'}
              </Badge>
            </li>
            <li>
              <ShieldCheck aria-hidden="true" />
              <span>Estoque</span>
              <Badge tone={canReadStock ? 'success' : 'neutral'}>
                {canReadStock ? 'liberado' : 'sem acesso'}
              </Badge>
            </li>
            <li>
              <BadgeCheck aria-hidden="true" />
              <span>Relatórios</span>
              <Badge tone={canReadReport ? 'success' : 'neutral'}>
                {canReadReport ? 'liberado' : 'sem acesso'}
              </Badge>
            </li>
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Visão geral da operação"
          description="Dados consultados em /v1/admin/reports/overview."
        />

        {!canReadReport ? (
          <PermissionDenied message="Seu perfil não tem a permissão report:read." />
        ) : null}

        {error ? <ErrorAlert message={error} /> : null}
        {isLoading ? <Spinner label="Consultando relatório" /> : null}

        {overview ? (
          <div className="overview-stats">
            <div className="stat">
              <Clock3 aria-hidden="true" />
              <span>Gerado em</span>
              <strong>{formatDateTime(overview.generatedAt)}</strong>
            </div>
            <div className="stat">
              <ShieldCheck aria-hidden="true" />
              <span>Perfil do solicitante</span>
              <strong>{roleLabel(overview.requestedBy.role)}</strong>
            </div>
            <div className="stat">
              <BadgeCheck aria-hidden="true" />
              <span>ID do solicitante</span>
              <strong className="mono">{overview.requestedBy.id}</strong>
            </div>
          </div>
        ) : null}
      </Card>

      <div className="dashboard-grid">
        {canReadProducts ? (
          <Link to="/products" className="quick-link">
            <div>
              <p className="eyebrow">Catálogo</p>
              <h2>Produtos e variações</h2>
              <p>Consulte, crie e arquive produtos da loja.</p>
            </div>
            <ArrowUpRight aria-hidden="true" />
          </Link>
        ) : null}

        {canReadStock ? (
          <Link to="/stock" className="quick-link">
            <div>
              <p className="eyebrow">Estoque</p>
              <h2>Saldos e movimentações</h2>
              <p>Acompanhe depósitos, níveis e ajustes auditáveis.</p>
            </div>
            <ArrowUpRight aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </div>
  );
}
