#include "../original.h"

// 00502080
/* Remove a class 10 model 2 object (Beacon); only calls remove_object. */

void remove_beacon(T_object *object)

{
  remove_object(object);
  return;
}
