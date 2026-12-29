begin;

alter table public.gridacre_earning_rates
  drop constraint if exists gridacre_earning_rates_annual_bps_check,
  add constraint gridacre_earning_rates_annual_bps_check check (annual_bps >= 0);

commit;
