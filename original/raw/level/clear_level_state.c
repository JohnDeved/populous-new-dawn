#include "../original.h"

// 0042bfa0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Reset level state and set both random generators to 0x9d78afe */

void clear_level_state(void)

{
  int iVar1;
  uint *puVar2;
  undefined4 *puVar3;
  byte *pbVar4;
  byte (*pabVar5) [3];
  T_terrain_light *ptVar6;
  T_order *poVar7;
  int *piVar8;

  game_state.random = 0x9d78afe;
  game_state.tree_bank_toggle = 0;
  cosmetic_random = 0x9d78afe;
  puVar2 = video_palette;
  for (iVar1 = 0x100; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar2 = 0;
    puVar2 = puVar2 + 1;
  }
  set_text_palette_entries(video_palette,1);
  game_state.order_turn = 0;
  game_state.turn = 0;
  game_state.class_counters[0] = 0;
  game_state.class_counters[1] = 0;
  game_state.class_counters[2] = 0;
  game_state.class_counters[3] = 0;
  game_state.class_counters[4] = 0;
  game_state.class_counters[5] = 0;
  game_state.class_counters[6] = 0;
  game_state.class_counters[7] = 0;
  game_state.class_counters[8] = 0;
  game_state.class_counters[9] = 0;
  game_state.class_counters[10] = 0;
  game_state.class_counters[0xb] = 0;
  puVar3 = &DAT_00974110;
  for (iVar1 = 0x14; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar3 = 0;
    puVar3 = puVar3 + 1;
  }
  message_box_text = 0;
  extra_turns = 0;
  level_flags = level_flags | 0x10040;
  level_flags_2 = level_flags_2 & 0xffff9fff | 0x800010;
  pbVar4 = &message_box_state;
  for (iVar1 = 0x1c; iVar1 != 0; iVar1 = iVar1 + -1) {
    pbVar4[0] = 0;
    pbVar4[1] = 0;
    pbVar4[2] = 0;
    pbVar4[3] = 0;
    pbVar4 = pbVar4 + 4;
  }
  pbVar4[0] = 0;
  pbVar4[1] = 0;
  _DAT_0089bbf3 = 0;
  (*(uint32_t *)&opening_camera_kind) = 0;
  _DAT_0089bbfb = 0;
  world_view_step = 0;
  DAT_0089ce35 = 0;
  (*(uint32_t *)&DAT_0089bbff) = 0;
  _cam_1_x = 0;
  (*(uint32_t *)&cam_1_angle_related) = 0;
  reset_globe();
  session_flags = session_flags & 0xffbfdfff;
  FUN_00475530();
  game_state.units_allocated = 0;
  PART(game_state,858438,1) = 0;
  game_state.start_ground_changed[0] = 0;
  game_state.start_ground_changed[1] = 0;
  game_state.start_ground_changed[2] = 0;
  game_state.start_ground_changed[3] = 0;
  game_state.order_count = 0;
  guard_post_preview = (T_object *)0x0;
  game_state.light_count = 0;
  vconfig_index_start = 0;
  draw_mode = 0;
  current_obj_num = 0xff;
  game_state.order_cursor = 1;
  pabVar5 = (byte (*) [3])&game_state.landing_reservation_count;
  for (iVar1 = 0xd; iVar1 != 0; iVar1 = iVar1 + -1) {
    *(byte *)((int)pabVar5 + 0) = 0;
    *(byte *)((int)pabVar5 + 1) = 0;
    *(byte *)((int)pabVar5 + 2) = 0;
    *(byte *)((int)(pabVar5 + 1) + 0) = 0;
    pabVar5 = (byte (*) [3])(pabVar5[1] + 1);
  }
  ptVar6 = game_state.lights;
  for (iVar1 = 0x2fa; iVar1 != 0; iVar1 = iVar1 + -1) {
    ptVar6->enabled = 0;
    ptVar6->f1 = 0;
    ptVar6->strength = 0;
    ptVar6->flicker = 0;
    ptVar6 = (T_terrain_light *)&ptVar6->x;
  }
  ptVar6->enabled = 0;
  ptVar6->f1 = 0;
  poVar7 = game_state.orders;
  for (iVar1 = 2000; iVar1 != 0; iVar1 = iVar1 + -1) {
    poVar7->command = 0;
    poVar7->flags = 0;
    poVar7->references = 0;
    poVar7 = (T_order *)&poVar7->object;
  }
  piVar8 = &game_state.probed_route_length;
  for (iVar1 = 0x2bd0; iVar1 != 0; iVar1 = iVar1 + -1) {
    *piVar8 = 0;
    piVar8 = piVar8 + 1;
  }
  *(undefined2 *)piVar8 = 0;
  return;
}
