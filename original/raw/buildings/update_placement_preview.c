#include "../original.h"

// 004b8f50
/* Move the preview of the chosen building or guard post */

void update_placement_preview(void)

{
  short sVar1;
  char cVar2;
  int iVar3;
  byte bStack_d;
  uint local_c;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  if (pointer_tool == 7) {
    session_flags = session_flags & 0xffdfffff;
    sVar1 = *(short *)(build_menu_models + (char)preview_menu_entry * 0x12);
    if ((sVar1 != 0x11) && ((preview_cell & 0x10000) != 0)) {
      apply_plan_to_ground
                (preview_cell,CONCAT22((short)((uint)((char)preview_menu_entry * 2) >> 0x10),sVar1),
                 preview_turn,0,1);
    }
    preview_turn = build_menu_models[(char)preview_menu_entry * 0x12 + 2];
    iVar3 = (char)preview_menu_entry * 0x12;
    preview_cell = minimap_state_and_cache;
    if ((minimap_state_and_cache & 0x10000) != 0) {
      if (sVar1 != 0x11) {
        apply_plan_to_ground
                  (minimap_state_and_cache,
                   CONCAT22((short)((uint)iVar3 >> 0x10),*(undefined2 *)(build_menu_models + iVar3))
                   ,preview_turn,player_tribe,0);
        return;
      }
      local_c = minimap_state_and_cache & 0xffff;
      cVar2 = guard_post_allowed(local_c,0,0);
      if (cVar2 == '\0') {
        session_flags = session_flags | 0x200000;
        if (guard_post_preview != (T_object *)0x0) {
          delete_object(guard_post_preview);
          guard_post_preview = (T_object *)0x0;
        }
      }
      else {
        bStack_d = (byte)(minimap_state_and_cache >> 8) & 0xfe;
        frame_8.local_8.x = (((ushort)minimap_state_and_cache & 0xfe) + 1) * 0x100;
        frame_8.local_8.y = (bStack_d + 1) * 0x100;
        iVar3 = calc_point_height(frame_8.local_8.x,frame_8.local_8.y);
        frame_8.local_8.height = (short)iVar3;
        if ((guard_post_preview == (T_object *)0x0) &&
           (guard_post_preview = create_secondary_object(10,0x10,player_tribe,&frame_8.local_8),
           guard_post_preview != (T_object *)0x0)) {
          guard_post_preview->render_flags = guard_post_preview->render_flags & 0xff7f;
          *(undefined2 *)&guard_post_preview->field_0x70 = 0;
        }
        local_c = minimap_state_and_cache & 0xffff;
        cVar2 = guard_post_allowed(local_c,0,0);
        if (cVar2 == '\0') {
          session_flags = session_flags | 0x200000;
        }
        if (guard_post_preview != (T_object *)0x0) {
          move_object(guard_post_preview,&frame_8.local_8);
          return;
        }
      }
    }
  }
  return;
}
