ALTER TABLE "stock_movements" DROP CONSTRAINT "stock_movements_type_valid";--> statement-breakpoint
ALTER TABLE "stock_movements" DROP CONSTRAINT "stock_movements_direction";--> statement-breakpoint
-- Receipts are gone until purchase orders: existing ones become stock-count adjustments.
UPDATE "stock_movements" SET "type" = 'adjustment', "reason" = 'count' WHERE "type" = 'receipt';--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_type_valid" CHECK ("stock_movements"."type" in ('adjustment', 'transfer_out', 'transfer_in'));--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_direction" CHECK (case "stock_movements"."type"
        when 'transfer_in' then "stock_movements"."quantity" > 0
        when 'transfer_out' then "stock_movements"."quantity" < 0
        else true end);