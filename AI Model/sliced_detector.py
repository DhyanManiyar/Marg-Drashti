"""Single-class SAHI adapter for frame-independent plate detection."""
from sahi.slicing import get_slice_bboxes
from sahi.prediction import ObjectPrediction
from sahi.postprocess.combine import NMSPostprocess


class SlicedDetector:
    def __init__(self, detector):
        self.base = detector
        self.merge = NMSPostprocess(match_metric="IOS", match_threshold=0.5,
                                    class_agnostic=True)

    def detect(self, frame, full=None):
        if full is None:
            full = self.base.detect(frame)
        h, w = frame.shape[:2]
        # Two slices per axis with 20% overlap, rounded up to cover the edges.
        tiles = get_slice_bboxes(h, w, (5*h+8)//9, (5*w+8)//9,
                                 overlap_height_ratio=0.2, overlap_width_ratio=0.2)
        if len(tiles) == 1:
            return full
        candidates = [ObjectPrediction(bbox=list(box), score=score, category_id=0)
                      for box, score in full]
        for x, y, right, bottom in tiles:
            for (a,b,c,d), score in self.base.detect(frame[y:bottom, x:right]):
                candidates.append(ObjectPrediction(bbox=[x+a,y+b,x+c,y+d],
                                                    score=score, category_id=0))
        return [(tuple(p.bbox.to_xyxy()), float(p.score.value))
                for p in self.merge(candidates)] if candidates else []
