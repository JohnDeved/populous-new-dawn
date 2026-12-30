#include "../original.h"

// 004d4d10
/* Smoke of a vanishing ghost, with optional sound */

void create_ghost_puff(T_object *object,char param_2)

{
  T_object *object_00;

  if (param_2 != '\0') {
    play_sound(object,0x22,0);
  }
  object_00 = create_object(7,0x20,object->tribe,(T_position *)&object->x);
  if (object_00 != (T_object *)0x0) {
    if ((object_00->flags2 & 0x100000) == 0) {
      empty_unit_function(object_00);
      object_00->state = 0x24;
      init_object_state(object_00);
    }
    *(undefined2 *)&object_00->field_0x6c = 0xf;
    set_object_model(&object_00->sprite,0x2c,0x579);
    if (object->tribe != -1) {
      object_00->palette = tribe_palette[object->tribe][3] - 2;
      return;
    }
    object_00->palette = 0;
  }
  return;
}
