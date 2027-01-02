#include "../original.h"

// 0042c8f0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Reset camera, hover, message and countdown state for a level */

void clear_level_interface(void)

{
  int iVar1;
  undefined4 *puVar2;

  DAT_0089c6e1 = 0xffff;
  PTR_008922e8 = (T_object *)0x0;
  guard_post_preview = (T_object *)0x0;
  DAT_0089ce43 = 0;
  DAT_0089d160 = 0;
  render_var_1 = 0;
  attack_alert = 0;
  _DAT_008922e4 = 0;
  last_defeated_tribe = -1;
  sky_flash_counter = 0;
  level_flags_1 = level_flags_1 & 0xfeffffff;
  clear_resolution_related();
  clear_modifier_keys();
  clear_tower_alarm();
  game_state.walk_map_pointer = 0x96aaba;
  level_flags_1 = level_flags_1 & 0xbfffffff;
  clear_buffer_6513e0();
  view_change_left = 0;
  level_flags_1 = level_flags_1 & 0xffffffdf;
  session_flags_2 = session_flags_2 & 0xfffffdf7;
  session_flags = session_flags & 0xffefffff;
  level_flags_2 = level_flags_2 & 0xfdafffff;
  _DAT_0089bc22 = 0;
  _DAT_0089bc26 = 0;
  puVar2 = (int *)people_shown_last;
  for (iVar1 = 0x2e; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar2 = 0;
    puVar2 = puVar2 + 1;
  }
  PART(campaign_record,5008,4) = PART(campaign_record,5008,4) & 0xfb7fffff;
  level_flags = level_flags & 0xfeffffff;
  start_countdown(0,0);
  stop_countdown();
  hide_countdown();
  return;
}
