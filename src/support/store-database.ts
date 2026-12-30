import mysql, { type Connection, type RowDataPacket } from 'mysql2/promise';
import { env } from './env.ts';

/**
 * Read-only queries for facts no API exposes. Limited on purpose to two questions:
 * how much stock is held, and how many orders exist for a shopper in any state.
 */
export class StoreDatabase {
  private readonly connection: Connection;

  private constructor(connection: Connection) {
    this.connection = connection;
  }

  static async connect(): Promise<StoreDatabase> {
    return new StoreDatabase(
      await mysql.createConnection({
        host: env.DB_HOST,
        port: env.DB_PORT,
        user: env.DB_USER,
        password: env.DB_PASSWORD,
        database: env.DB_NAME,
      }),
    );
  }

  /** Units held by unpaid checkouts, which the available stock must account for. */
  async heldStock(productId: number): Promise<number> {
    const [rows] = await this.connection.execute<RowDataPacket[]>(
      `SELECT COALESCE(SUM(r.stock_quantity), 0) AS held
         FROM wp_wc_reserved_stock r JOIN wp_wc_orders o ON o.id = r.order_id
        WHERE r.product_id = ? AND r.expires > NOW()
          AND o.status IN ('wc-pending', 'wc-checkout-draft', 'wc-failed')`,
      [productId],
    );
    return Number(rows[0]?.held);
  }

  /** Statuses of every order row for a billing e-mail, drafts included, oldest first. */
  async orderStatuses(email: string): Promise<string[]> {
    const [rows] = await this.connection.execute<RowDataPacket[]>(
      `SELECT status FROM wp_wc_orders WHERE type = 'shop_order' AND billing_email = ? ORDER BY id`,
      [email],
    );
    return rows.map((row) => String(row.status));
  }

  close(): Promise<void> {
    return this.connection.end();
  }
}
