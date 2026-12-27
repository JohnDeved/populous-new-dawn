#include "../original.h"

// 00509000
/* Set how high an info panel floats above an object, by its kind and size. */

void panel_height_offset(T_info_panel *panel,T_object *object)

{
  byte bVar1;
  ushort uVar2;
  int iVar3;

  *(undefined2 *)&panel->field_0x8 = 0;
  if (object->class == 2) {
    if (object->model == 0x13) {
      *(undefined2 *)&panel->field_0x8 = 0x140;
      return;
    }
  }
  else {
    if (object->class != 9) {
      bVar1 = draw_types[object->draw_type].kind;
      if (bVar1 == 1) {
        *(short *)&panel->field_0x8 = *(short *)(hfx_0_addr + 6 + (short)object->sprite * 8) << 3;
        return;
      }
      if (bVar1 != 3) {
        if (bVar1 != 10) {
          return;
        }
        iVar3 = frame_main_sprite((int)(short)object->sprite);
        *(short *)&panel->field_0x8 = *(short *)(iVar3 + 6) << 3;
        return;
      }
      uVar2 = object->sprite;
      if ((object->render_flags & 0x200) != 0) {
        *(short *)&panel->field_0x8 =
             (short)((int)((int)(objs0_mem[(short)uVar2].bounds_max[1] / 2) *
                          objs0_mem[(short)uVar2].scale) / (int)objs0_mem[(short)uVar2].scale);
        return;
      }
      *(short *)&panel->field_0x8 = objs0_mem[(short)uVar2].bounds_max[1] / 2;
      return;
    }
    *(undefined2 *)&panel->field_0x8 = 0x40;
  }
  return;
}
