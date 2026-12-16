package com.ems.controller;

import com.ems.entity.Department;
import com.ems.exception.ResourceNotFoundException;
import com.ems.repository.DepartmentRepository;
import com.ems.repository.EmployeeRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/departments")
public class DepartmentController {
    private final DepartmentRepository departmentRepository;
    private final EmployeeRepository employeeRepository;

    public DepartmentController(DepartmentRepository departmentRepository, EmployeeRepository employeeRepository) {
        this.departmentRepository = departmentRepository;
        this.employeeRepository = employeeRepository;
    }

    @GetMapping
    public List<Map<String, Object>> getAll() {
        return departmentRepository.findAll().stream().map(d -> Map.<String, Object>of(
            "id", d.getId(),
            "department_name", d.getDepartmentName(),
            "description", d.getDescription(),
            "department_head", d.getDepartmentHead(),
            "employee_count", employeeRepository.countByDepartmentId(d.getId())
        )).toList();
    }

    @GetMapping("/{id}")
    public Department getById(@PathVariable Long id) {
        return departmentRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Department not found: " + id));
    }

    @PostMapping
    public ResponseEntity<Department> create(@Valid @RequestBody Department dept) {
        return ResponseEntity.status(HttpStatus.CREATED).body(departmentRepository.save(dept));
    }

    @PutMapping("/{id}")
    public Department update(@PathVariable Long id, @Valid @RequestBody Department payload) {
        Department existing = departmentRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Department not found: " + id));
        existing.setDepartmentName(payload.getDepartmentName());
        existing.setDescription(payload.getDescription());
        existing.setDepartmentHead(payload.getDepartmentHead());
        return departmentRepository.save(existing);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        if (employeeRepository.countByDepartmentId(id) > 0) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("error", "Cannot delete department with assigned employees."));
        }
        departmentRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("message", "Department deleted."));
    }
}
