#pragma once
#include "records/objects.h"

extern "C" {
  /** Whether carriers can still take some of this tree or log. */
  bool wood_is_free(const Object *wood);
}
