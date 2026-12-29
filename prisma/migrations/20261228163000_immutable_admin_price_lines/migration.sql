CREATE TRIGGER "BookingRoomAgreedPriceLine_immutable"
  BEFORE UPDATE OR DELETE ON "BookingRoomAgreedPriceLine"
  FOR EACH ROW EXECUTE FUNCTION "keva_reject_price_fact_mutation"();
