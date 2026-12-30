#include "../original.h"

// 0046ec80
/* Draw the models of a cell, each once in a picture. Kinds: 3 a model, 4 with stages, 14 the model of
   another object. The original counts the trees and shields in view here too, for the ambient sounds.
   That part is left to the sound of the page, as those numbers are for nothing else */
void queue_cell_objects(T_cell *cell)
{
  for (T_object *object = object_by_id[(short)cell->first_object]; object; object = object_by_id[object->cell_next]) {
    int kind = object->render_flags & 0x10 ? 0 : draw_types[object->draw_type].kind;
    if (kind == 4) {
      object->render_flags |= 1;
      draw_staged_model(object);
    }
    T_object *shown = kind == 14 ? object_by_id[*(ushort *)&object->field_0x68] : object;
    if (kind != 3 && kind != 14 || !shown || shown->render_flags & 1) continue;
    shown->render_flags |= 1;
    if (shown->render_flags & 8) morph_model(shown);
    draw_model(shown);
  }
}
