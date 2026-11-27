CREATE TABLE "stock_levels" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"warehouse_id" uuid NOT NULL,
	"product_brand_id" uuid NOT NULL,
	"quantity" numeric(14, 3) DEFAULT '0' NOT NULL,
	"reorder_level" numeric(14, 3),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_levels_quantity_non_negative" CHECK ("stock_levels"."quantity" >= 0),
	CONSTRAINT "stock_levels_reorder_level_non_negative" CHECK ("stock_levels"."reorder_level" >= 0)
);
--> statement-breakpoint
CREATE TABLE "stock_movements" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"warehouse_id" uuid NOT NULL,
	"product_brand_id" uuid NOT NULL,
	"type" text NOT NULL,
	"quantity" numeric(14, 3) NOT NULL,
	"balance_after" numeric(14, 3) NOT NULL,
	"reason" text,
	"transfer_id" uuid,
	"note" text,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_movements_type_valid" CHECK ("stock_movements"."type" in ('receipt', 'adjustment', 'transfer_out', 'transfer_in')),
	CONSTRAINT "stock_movements_reason_valid" CHECK ("stock_movements"."reason" in ('count', 'damaged', 'lost', 'found', 'other')),
	CONSTRAINT "stock_movements_quantity_non_zero" CHECK ("stock_movements"."quantity" <> 0),
	CONSTRAINT "stock_movements_balance_non_negative" CHECK ("stock_movements"."balance_after" >= 0),
	CONSTRAINT "stock_movements_reason_consistent" CHECK (("stock_movements"."type" = 'adjustment') = ("stock_movements"."reason" is not null)),
	CONSTRAINT "stock_movements_transfer_consistent" CHECK (("stock_movements"."type" in ('transfer_out', 'transfer_in')) = ("stock_movements"."transfer_id" is not null)),
	CONSTRAINT "stock_movements_direction" CHECK (case "stock_movements"."type"
        when 'receipt' then "stock_movements"."quantity" > 0
        when 'transfer_in' then "stock_movements"."quantity" > 0
        when 'transfer_out' then "stock_movements"."quantity" < 0
        else true end)
);
--> statement-breakpoint
ALTER TABLE "stock_levels" ADD CONSTRAINT "stock_levels_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_levels" ADD CONSTRAINT "stock_levels_product_brand_id_product_brands_id_fk" FOREIGN KEY ("product_brand_id") REFERENCES "public"."product_brands"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_product_brand_id_product_brands_id_fk" FOREIGN KEY ("product_brand_id") REFERENCES "public"."product_brands"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "stock_levels_warehouse_item_unique" ON "stock_levels" USING btree ("warehouse_id","product_brand_id");--> statement-breakpoint
CREATE INDEX "stock_levels_product_brand_id_idx" ON "stock_levels" USING btree ("product_brand_id");--> statement-breakpoint
CREATE INDEX "stock_movements_item_warehouse_created_idx" ON "stock_movements" USING btree ("product_brand_id","warehouse_id","created_at");--> statement-breakpoint
CREATE INDEX "stock_movements_warehouse_created_idx" ON "stock_movements" USING btree ("warehouse_id","created_at");--> statement-breakpoint
CREATE INDEX "stock_movements_transfer_id_idx" ON "stock_movements" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "stock_movements_created_by_idx" ON "stock_movements" USING btree ("created_by_id");