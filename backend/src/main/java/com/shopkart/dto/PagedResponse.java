package com.shopkart.dto;

import java.util.List;

public record PagedResponse<T>(
        List<T> items,
        long totalItems,
        int currentPage,
        int totalPages,
        int pageSize) {
}
