import type { UserRole } from '@varejao-store/contracts/auth';
import type { ProductStatus, StockMovementReason } from '@varejao-store/contracts/catalog';

const roleLabels: Record<UserRole, string> = {
  admin: 'Administrador',
  manager: 'Gerente',
  stock_clerk: 'Estoquista',
  sales: 'Vendas',
  customer: 'Cliente'
};

export function roleLabel(role: string | null | undefined): string {
  if (!role) {
    return 'Sem perfil';
  }

  return role in roleLabels ? roleLabels[role as UserRole] : role;
}

const productStatusLabels: Record<ProductStatus, string> = {
  draft: 'Rascunho',
  active: 'Ativo',
  archived: 'Arquivado'
};

export function productStatusLabel(status: ProductStatus): string {
  return productStatusLabels[status];
}

export function productStatusTone(status: ProductStatus): 'neutral' | 'success' | 'warning' {
  if (status === 'active') {
    return 'success';
  }

  if (status === 'draft') {
    return 'warning';
  }

  return 'neutral';
}

const stockMovementReasonLabels: Record<StockMovementReason, string> = {
  initial_count: 'Contagem inicial',
  purchase_receipt: 'Recebimento de compra',
  sale: 'Venda',
  sale_cancelation: 'Cancelamento de venda',
  return: 'Devolução',
  adjustment: 'Ajuste',
  transfer_in: 'Transferência de entrada',
  transfer_out: 'Transferência de saída',
  damage: 'Avaria',
  loss: 'Perda',
  correction: 'Correção'
};

export function stockMovementReasonLabel(reason: StockMovementReason): string {
  return stockMovementReasonLabels[reason];
}
