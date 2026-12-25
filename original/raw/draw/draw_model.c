#include "drawn_model.h"

// 004708d0
/* Splashes, dust and wobble of a finished model */
void draw_model(T_object *object)
{
  T_position shown = place_shown(object);
  int own = object->render_flags & 0x200;
  uint scale = own ? *(uint *)&object->field_0x68 : objs0_mem[(short)object->sprite].scale;
  splash(object, scale, shown, shown, object->flags2 & 4 && !(object->flags3 & 0x100000));
  count_wobble(object);
}
