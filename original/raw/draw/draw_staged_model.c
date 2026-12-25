#include "drawn_model.h"

// 00471c40
/* The same for a model with stages of construction. Its points do not move between two turns */
void draw_staged_model(T_object *object)
{
  T_position standing = {object->x, object->y, object->height};
  splash(object, objs0_mem[(short)object->sprite].scale, standing, place_shown(object),
         object->flags2 & 4 && !(object->flags3 & 0x4000000));
  count_wobble(object);
}
